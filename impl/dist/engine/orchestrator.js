// src/engine/orchestrator.ts
// OBJ-035 — Orchestrator: Main render loop coordinating Puppeteer, FFmpeg,
// and the virtualized clock per seed Section 4.4 steps 1-5.
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { performance } from 'node:perf_hooks';
import { loadManifest, loadManifestFromFile, computeTotalDuration } from '../manifest/loader.js';
import { FrameClock } from './frame-clock.js';
import { PuppeteerBridge } from './puppeteer-bridge.js';
import { PageProtocol } from './page-protocol.js';
import { FrameCapture } from './frame-capture.js';
import { FFmpegEncoder, resolveFFmpegPath } from './ffmpeg-encoder.js';
import { getCameraPath } from '../camera/registry.js';
import { computeMinCylinderExtents } from '../spatial/backdrop-coverage.js';
import { CompositePath } from '../scenes/cameras/composite-path.js';
import { OnerManager } from '../scenes/oner-mode.js';
import { PhysicsCamera } from '../scenes/cameras/physics-camera.js';
import { getPhysicsProfile } from '../scenes/cameras/physics-profiles.js';
export class OrchestratorError extends Error {
    code;
    frame;
    cause;
    validationErrors;
    constructor(code, message, options) {
        super(message);
        this.name = 'OrchestratorError';
        this.code = code;
        this.frame = options?.frame ?? -1;
        this.cause = options?.cause;
        this.validationErrors = options?.validationErrors;
        Object.setPrototypeOf(this, OrchestratorError.prototype);
    }
}
// ────────────────────────────────────────────
// Orchestrator class
// ────────────────────────────────────────────
/**
 * The main rendering orchestrator for depthkit.
 *
 * Composes the full pipeline per seed Section 4.4:
 * Validation -> Infrastructure Launch -> Frame Render Loop -> Finalization.
 *
 * NOT reusable — one instance per render. Not thread-safe.
 */
export class Orchestrator {
    config;
    used = false;
    constructor(config) {
        this.config = config;
    }
    async render() {
        // D10: not reusable
        if (this.used) {
            throw new OrchestratorError('RENDER_FAILED', 'Orchestrator has already been used. Create a new instance.');
        }
        this.used = true;
        const totalStart = performance.now();
        // ── Phase A: Validation & Pre-Flight ──
        // A1: Validate manifest (D7, C-10)
        let manifest;
        let warnings = [];
        if (this.config.skipValidation) {
            manifest = this.config.manifest;
        }
        else {
            const result = loadManifest(this.config.manifest, this.config.registry);
            if (!result.success) {
                const errors = result.errors;
                throw new OrchestratorError('MANIFEST_INVALID', `Manifest validation failed with ${errors.filter(e => e.severity === 'error').length} error(s)`, { validationErrors: errors });
            }
            manifest = result.manifest;
            warnings = [...result.warnings];
        }
        // A2: Sort scenes by start_time (stable sort, D11)
        const sortedScenes = [...manifest.scenes].sort((a, b) => a.start_time - b.start_time);
        // A3: Resolve geometry and camera presets for all scenes (D12)
        const resolvedScenes = [];
        for (const scene of sortedScenes) {
            // Resolve geometry from geometryRegistry
            const geometry = this.config.geometryRegistry[scene.geometry];
            if (!geometry) {
                throw new OrchestratorError('GEOMETRY_NOT_FOUND', `Scene '${scene.id}': geometry '${scene.geometry}' not found in geometryRegistry. Available: ${Object.keys(this.config.geometryRegistry).join(', ') || '(none)'}`);
            }
            // Resolve camera from cameraRegistry
            let cameraPreset;
            try {
                cameraPreset = getCameraPath(this.config.cameraRegistry, scene.camera);
            }
            catch {
                throw new OrchestratorError('CAMERA_NOT_FOUND', `Scene '${scene.id}': camera '${scene.camera}' not found in cameraRegistry. Available: ${Object.keys(this.config.cameraRegistry).join(', ') || '(none)'}`);
            }
            resolvedScenes.push({
                scene,
                geometry,
                cameraPreset,
                startTime: scene.start_time,
                endTime: scene.start_time + scene.duration,
            });
        }
        // A4: Compute total duration and create FrameClock (D17)
        const totalDuration = computeTotalDuration(manifest);
        const clock = FrameClock.fromDuration(manifest.composition.fps, totalDuration);
        // A5: Check for per-plane opacity warnings (D18)
        for (let i = 0; i < manifest.scenes.length; i++) {
            const scene = manifest.scenes[i];
            for (const [slotName, planeRef] of Object.entries(scene.planes)) {
                if (planeRef.opacity !== undefined && planeRef.opacity !== 1.0) {
                    warnings.push({
                        path: `scenes[${i}].planes.${slotName}.opacity`,
                        code: 'UNSUPPORTED_FEATURE',
                        message: `Per-plane opacity (${planeRef.opacity}) is not supported in V1. Plane '${slotName}' in scene '${scene.id}' will render at full opacity.`,
                        severity: 'warning',
                    });
                }
            }
        }
        // A6: Pre-flight image existence check (D15, D8)
        const assetsDir = this.config.assetsDir ?? process.cwd();
        const missingFiles = [];
        for (const resolved of resolvedScenes) {
            for (const [slotName, planeRef] of Object.entries(resolved.scene.planes)) {
                const src = planeRef.src;
                // Skip protocol-prefixed paths
                if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
                    continue;
                }
                // Resolve path
                const resolvedPath = path.isAbsolute(src) ? src : path.resolve(assetsDir, src);
                try {
                    await fs.access(resolvedPath, fs.constants.R_OK);
                }
                catch {
                    missingFiles.push({
                        sceneName: resolved.scene.id,
                        slotName,
                        resolvedPath,
                    });
                }
            }
        }
        if (missingFiles.length > 0) {
            const details = missingFiles.map(f => `  Scene '${f.sceneName}', slot '${f.slotName}': ${f.resolvedPath}`).join('\n');
            throw new OrchestratorError('SCENE_SETUP_FAILED', `Missing image files:\n${details}`);
        }
        // ── Phase B: Infrastructure Launch ──
        let bridge = null;
        let protocol = null;
        let capture = null;
        let encoder = null;
        let rendererInfo = {
            initialized: false,
            canvasSize: [0, 0],
            webglVersion: '',
            vendor: 'unknown',
            gpuRenderer: 'unknown',
            maxTextureSize: 0,
            antialias: false,
        };
        const { width, height, fps } = manifest.composition;
        const hasAudio = !!manifest.composition.audio;
        const tempVideoPath = hasAudio
            ? `${this.config.outputPath}.tmp.video.mp4`
            : this.config.outputPath;
        try {
            // B1: Resolve FFmpeg path
            let ffmpegPath;
            try {
                ffmpegPath = await resolveFFmpegPath(this.config.ffmpegPath);
            }
            catch (err) {
                throw new OrchestratorError('ENCODE_FAILED', `FFmpeg resolution failed: ${err.message}`, { cause: err });
            }
            // B2: Launch headless Chromium
            const bridgeConfig = {
                width,
                height,
                gpu: this.config.gpu ?? false,
                debug: this.config.debug ?? false,
                extraArgs: this.config.extraArgs ?? [],
            };
            if (this.config.chromiumPath) {
                bridgeConfig.executablePath = this.config.chromiumPath;
            }
            bridge = new PuppeteerBridge(bridgeConfig);
            try {
                await bridge.launch();
            }
            catch (err) {
                bridge = null;
                throw new OrchestratorError('BROWSER_LAUNCH_FAILED', `Failed to launch browser: ${err.message}`, { cause: err });
            }
            // B3: Initialize Three.js renderer via PageProtocol (D19)
            protocol = new PageProtocol(bridge);
            try {
                const initConfig = {
                    width,
                    height,
                    fov: 50, // Default FOV
                };
                rendererInfo = await protocol.initialize(initConfig);
            }
            catch (err) {
                throw new OrchestratorError('PAGE_INIT_FAILED', `Failed to initialize Three.js: ${err.message}`, { cause: err });
            }
            // B4: Create FrameCapture and FFmpegEncoder
            capture = new FrameCapture(bridge, {
                strategy: this.config.captureStrategy ?? 'viewport-png',
            });
            encoder = new FFmpegEncoder({
                outputPath: tempVideoPath,
                width,
                height,
                fps,
                preset: this.config.encodingPreset ?? 'medium',
                crf: this.config.crf ?? 23,
                ffmpegPath,
            });
            try {
                await encoder.start();
            }
            catch (err) {
                throw new OrchestratorError('ENCODE_FAILED', `Failed to start FFmpeg: ${err.message}`, { cause: err });
            }
            // ── Phase C: Frame Render Loop (C-02, C-03) ──
            const isOnerMode = manifest.composition.mode === 'oner' && manifest.oner;
            const renderStart = performance.now();
            if (isOnerMode) {
                // ── Oner Mode Render Loop ──
                // Single continuous scene with composite camera path
                await this.renderOnerMode(manifest, resolvedScenes, clock, protocol, bridge, capture, encoder, assetsDir, fps, renderStart);
            }
            else {
                // ── Standard Mode Render Loop ──
                const activeSceneIds = new Set();
                for (const tick of clock.frames()) {
                    const timestamp = tick.timestamp;
                    // C1: Determine active scene(s) for this timestamp
                    const frameScenes = this.getActiveScenesForTimestamp(resolvedScenes, timestamp, tick);
                    const activeSceneIdsForFrame = frameScenes.map(s => s.resolved.scene.id);
                    // C2: Lazy setup — set up scenes needed but not yet on the page (D14)
                    for (const fs of frameScenes) {
                        const sceneId = fs.resolved.scene.id;
                        if (!activeSceneIds.has(sceneId)) {
                            const setupConfig = this.buildSceneSetupConfig(fs.resolved, assetsDir);
                            try {
                                const result = await protocol.setupScene(setupConfig);
                                if (!result.success) {
                                    const failedSlots = Object.entries(result.slots)
                                        .filter(([, s]) => s.status === 'error')
                                        .map(([name, s]) => `${name}: ${s.error}`)
                                        .join(', ');
                                    throw new OrchestratorError('SCENE_SETUP_FAILED', `Scene '${sceneId}' setup failed. Failed slots: ${failedSlots}`, { frame: tick.frame });
                                }
                            }
                            catch (err) {
                                if (err instanceof OrchestratorError)
                                    throw err;
                                throw new OrchestratorError('SCENE_SETUP_FAILED', `Scene '${sceneId}' setup failed: ${err.message}`, { frame: tick.frame, cause: err });
                            }
                            activeSceneIds.add(sceneId);
                        }
                    }
                    // C3: Render frame or clear for gap
                    if (frameScenes.length === 0) {
                        // Gap frame (D16): clear canvas to black
                        try {
                            await bridge.evaluate(() => {
                                const dk = window.depthkit;
                                if (dk && dk.renderer) {
                                    dk.renderer.clear();
                                }
                            });
                        }
                        catch (err) {
                            throw new OrchestratorError('RENDER_FAILED', `Gap frame clear failed: ${err.message}`, { frame: tick.frame, cause: err });
                        }
                    }
                    else {
                        // Build RenderFrameCommand
                        const passes = frameScenes.map(fs => {
                            const pass = {
                                sceneId: fs.resolved.scene.id,
                                opacity: fs.opacity,
                                camera: fs.camera,
                            };
                            if (fs.helperCamera) {
                                pass.helperCamera = fs.helperCamera;
                            }
                            return pass;
                        });
                        const command = {
                            passes,
                            debug: {
                                frame: tick.frame,
                                fps,
                                totalFrames: clock.totalFrames,
                            },
                        };
                        try {
                            await protocol.renderFrame(command);
                        }
                        catch (err) {
                            throw new OrchestratorError('RENDER_FAILED', `Frame ${tick.frame} render failed: ${err.message}`, { frame: tick.frame, cause: err });
                        }
                    }
                    // C4: Capture frame
                    let captureResult;
                    try {
                        captureResult = await capture.capture();
                    }
                    catch (err) {
                        throw new OrchestratorError('CAPTURE_FAILED', `Frame ${tick.frame} capture failed: ${err.message}`, { frame: tick.frame, cause: err });
                    }
                    // C5: Write to FFmpeg
                    try {
                        await encoder.writeFrame(captureResult.data);
                    }
                    catch (err) {
                        throw new OrchestratorError('ENCODE_FAILED', `Frame ${tick.frame} encode failed: ${err.message}`, { frame: tick.frame, cause: err });
                    }
                    // C6: Eager teardown — remove scenes no longer needed (D14)
                    const neededNow = new Set(activeSceneIdsForFrame);
                    for (const sceneId of [...activeSceneIds]) {
                        if (!neededNow.has(sceneId)) {
                            // Check if this scene will be needed for any future frame
                            const resolved = resolvedScenes.find(r => r.scene.id === sceneId);
                            if (resolved && !this.isSceneNeededAfter(resolved, resolvedScenes, timestamp, clock)) {
                                try {
                                    await protocol.teardownScene(sceneId);
                                }
                                catch {
                                    // Teardown errors are non-fatal
                                }
                                activeSceneIds.delete(sceneId);
                            }
                        }
                    }
                    // C7: Invoke onProgress callback (D9)
                    if (this.config.onProgress) {
                        const elapsedMs = performance.now() - renderStart;
                        const framesComplete = tick.frame + 1;
                        const progress = {
                            frame: tick.frame,
                            totalFrames: clock.totalFrames,
                            ratio: framesComplete / clock.totalFrames,
                            elapsedMs,
                            estimatedRemainingMs: tick.isLast ? 0 : (clock.totalFrames - framesComplete) * (elapsedMs / framesComplete),
                            throughputFps: framesComplete / (elapsedMs / 1000),
                            activeSceneIds: activeSceneIdsForFrame,
                        };
                        try {
                            const callbackResult = this.config.onProgress(progress);
                            if (callbackResult === false) {
                                throw new OrchestratorError('CANCELLED', 'Render cancelled by onProgress callback');
                            }
                        }
                        catch (err) {
                            if (err instanceof OrchestratorError && err.code === 'CANCELLED') {
                                throw err;
                            }
                            throw new OrchestratorError('CANCELLED', 'Render cancelled by onProgress callback', { cause: err });
                        }
                    }
                }
            } // end else (standard mode)
            const renderDurationMs = performance.now() - renderStart;
            // ── Phase D: Finalization ──
            // D1: Finalize FFmpeg
            let encoderResult;
            try {
                encoderResult = await encoder.finalize();
            }
            catch (err) {
                throw new OrchestratorError('ENCODE_FAILED', `FFmpeg finalization failed: ${err.message}`, { cause: err });
            }
            // Mark encoder as done so cleanup doesn't abort it
            encoder = null;
            // D2: Get final renderer info
            try {
                rendererInfo = await protocol.getRendererInfo();
            }
            catch {
                // Non-fatal, use the info from init
            }
            // D3: Dispose page and close browser
            try {
                await protocol.dispose();
            }
            catch { /* ignore */ }
            protocol = null;
            try {
                await bridge.close();
            }
            catch { /* ignore */ }
            bridge = null;
            // D4: Audio muxing (D6)
            let audioResult = null;
            if (hasAudio) {
                const audioSrc = manifest.composition.audio.src;
                const resolvedAudioPath = path.isAbsolute(audioSrc)
                    ? audioSrc
                    : path.resolve(assetsDir, audioSrc);
                try {
                    audioResult = await this.muxAudio(tempVideoPath, resolvedAudioPath, this.config.outputPath, ffmpegPath);
                    // Delete temp video file (D11)
                    try {
                        await fs.unlink(tempVideoPath);
                    }
                    catch { /* ignore */ }
                }
                catch (err) {
                    // Clean up temp video on audio mux failure
                    try {
                        await fs.unlink(tempVideoPath);
                    }
                    catch { /* ignore */ }
                    throw new OrchestratorError('AUDIO_MUX_FAILED', `Audio muxing failed: ${err.message}`, { cause: err });
                }
            }
            const totalDurationMs = performance.now() - totalStart;
            const captureStats = capture.getStats();
            return {
                outputPath: path.resolve(this.config.outputPath),
                totalFrames: clock.totalFrames,
                renderDurationMs,
                totalDurationMs,
                averageFrameMs: renderDurationMs / clock.totalFrames,
                videoDurationSeconds: clock.totalFrames / fps,
                captureStats,
                encoderResult,
                audioResult,
                rendererInfo,
                warnings,
            };
        }
        catch (err) {
            // Cleanup on failure (D2)
            if (encoder) {
                try {
                    encoder.abort();
                }
                catch { /* ignore */ }
            }
            if (protocol) {
                try {
                    await protocol.dispose();
                }
                catch { /* ignore */ }
            }
            if (bridge) {
                try {
                    await bridge.close();
                }
                catch { /* ignore */ }
            }
            // Delete partial output files (AC-25)
            try {
                await fs.unlink(tempVideoPath);
            }
            catch { /* ignore */ }
            if (hasAudio) {
                try {
                    await fs.unlink(this.config.outputPath);
                }
                catch { /* ignore */ }
            }
            if (err instanceof OrchestratorError) {
                throw err;
            }
            throw new OrchestratorError('RENDER_FAILED', `Unexpected error: ${err.message}`, { cause: err });
        }
    }
    // ── Oner Mode Rendering ──
    /**
     * Render in oner mode: single continuous scene with composite camera path.
     * The oner manifest defines regions (sub-environments), a composite camera
     * path (chained segments), and optional physics smoothing. The orchestrator
     * sets up a single Three.js scene with cylindrical_backdrop geometry and
     * drives the camera via CompositePath + PhysicsCamera each frame.
     */
    async renderOnerMode(manifest, resolvedScenes, clock, protocol, bridge, capture, encoder, assetsDir, fps, renderStart) {
        const onerBlock = manifest.oner;
        const { width, height } = manifest.composition;
        // Build CompositePath from oner.compositeCamera
        const cameraMap = new Map();
        for (const [name, preset] of Object.entries(this.config.cameraRegistry)) {
            cameraMap.set(name, preset);
        }
        const compositeConfig = {
            segments: onerBlock.compositeCamera.segments.map((s) => ({
                path: s.path,
                pathConfig: s.pathConfig,
                startT: s.startT,
                endT: s.endT,
                blendIn: s.blendIn ?? 0.5,
                blendOut: s.blendOut ?? 0.5,
                weight: s.weight ?? 1.0,
            })),
            blendEasing: onerBlock.compositeCamera.blendEasing || 'ease_in_out',
        };
        const compositePath = new CompositePath(compositeConfig, cameraMap);
        // Build OnerManager for region queries
        const onerConfig = {
            regions: onerBlock.regions.map((r) => ({
                id: r.id,
                startT: r.startT,
                endT: r.endT,
                panoramaTexture: r.panoramaTexture,
                fogConfig: r.fogConfig,
                floorTexture: r.floorTexture,
                ambientColor: r.ambientColor,
                poolObjects: (r.poolObjects || []).map((po) => ({
                    id: po.src?.split('/').pop()?.replace('.png', '') || 'obj',
                    src: po.src,
                    slotType: po.slot_type || po.slotType,
                    count: po.count,
                })),
            })),
            compositeCamera: compositeConfig,
            transitionDuration: onerBlock.transitionDuration ?? 2.0,
            backdropRadius: onerBlock.backdropRadius ?? 25,
        };
        const onerManager = new OnerManager(onerConfig);
        // Optional physics camera
        let physCam;
        if (onerBlock.physicsProfile) {
            try {
                const profile = getPhysicsProfile(onerBlock.physicsProfile);
                physCam = new PhysicsCamera(profile);
                const initPos = compositePath.getPosition(0);
                const initLook = compositePath.getLookAt(0);
                physCam.reset(initPos, initLook);
            }
            catch {
                // Physics profile not found — proceed without physics smoothing
            }
        }
        // Setup the single scene using the first scene definition from manifest
        const baseScene = resolvedScenes[0];
        if (baseScene) {
            const setupConfig = this.buildSceneSetupConfig(baseScene, assetsDir);
            // In oner mode, the panorama must respond to per-frame fog for
            // visual region differentiation (normally it's fogImmune in the
            // cylindrical_backdrop geometry definition).
            for (const slot of Object.values(setupConfig.slots)) {
                if (slot.fogImmune) {
                    slot.fogImmune = false;
                }
            }
            try {
                const result = await protocol.setupScene(setupConfig);
                if (!result.success) {
                    const failedSlots = Object.entries(result.slots)
                        .filter(([, s]) => s.status === 'error')
                        .map(([name, s]) => `${name}: ${s.error}`)
                        .join(', ');
                    throw new OrchestratorError('SCENE_SETUP_FAILED', `Oner scene setup failed. Failed slots: ${failedSlots}`);
                }
            }
            catch (err) {
                if (err instanceof OrchestratorError)
                    throw err;
                throw new OrchestratorError('SCENE_SETUP_FAILED', `Oner scene setup failed: ${err.message}`, { cause: err });
            }
        }
        const sceneId = baseScene?.scene.id || 'oner_scene';
        // Render each frame
        for (const tick of clock.frames()) {
            const t = tick.frame / clock.totalFrames;
            // Compute camera state — check if debug_observer is requested
            const manifestCamera = baseScene?.scene.camera;
            let cameraPos;
            let cameraLook;
            let cameraFov;
            if (manifestCamera === 'debug_observer') {
                // Debug mode: orbit the debug observer around the oner camera's current position
                const debugPreset = getCameraPath(this.config.cameraRegistry, 'debug_observer');
                if (debugPreset) {
                    // Get the oner camera's current position to use as orbit center
                    const onerPos = compositePath.getPosition(t);
                    const debugParams = {
                        ...((baseScene?.scene).camera_params || {}),
                        orbitCenter: [onerPos[0], onerPos[1], onerPos[2]],
                        lookAtTarget: [onerPos[0], onerPos[1], onerPos[2]],
                    };
                    const debugState = debugPreset.evaluate(t, debugParams);
                    cameraPos = [debugState.position[0], debugState.position[1], debugState.position[2]];
                    cameraLook = [debugState.lookAt[0], debugState.lookAt[1], debugState.lookAt[2]];
                    cameraFov = debugState.fov;
                }
                else {
                    // Fallback to composite path
                    const rawPos = compositePath.getPosition(t);
                    const rawLook = compositePath.getLookAt(t);
                    cameraPos = [rawPos[0], rawPos[1], rawPos[2]];
                    cameraLook = [rawLook[0], rawLook[1], rawLook[2]];
                    cameraFov = compositePath.getFov(t);
                }
            }
            else {
                const rawPos = compositePath.getPosition(t);
                const rawLook = compositePath.getLookAt(t);
                const rawFov = compositePath.getFov(t);
                if (physCam) {
                    physCam.step(rawPos, rawLook, 1 / fps);
                    const state = physCam.getState();
                    cameraPos = [...state.position];
                    cameraLook = [...state.lookAt];
                }
                else {
                    cameraPos = [rawPos[0], rawPos[1], rawPos[2]];
                    cameraLook = [rawLook[0], rawLook[1], rawLook[2]];
                }
                cameraFov = rawFov;
            }
            const camera = {
                position: cameraPos,
                lookAt: cameraLook,
                fov: cameraFov,
            };
            // Get fog state from OnerManager and apply
            const fogState = onerManager.getInterpolatedFog(t);
            // Build render command — in debug mode, show the oner camera as a helper
            let helperCamera;
            if (manifestCamera === 'debug_observer') {
                // Show the oner composite path camera as a wireframe frustum
                const onerPos = compositePath.getPosition(t);
                const onerLook = compositePath.getLookAt(t);
                const onerFov = compositePath.getFov(t);
                helperCamera = {
                    position: [onerPos[0], onerPos[1], onerPos[2]],
                    lookAt: [onerLook[0], onerLook[1], onerLook[2]],
                    fov: onerFov,
                };
            }
            const pass = {
                sceneId,
                opacity: 1.0,
                camera,
                helperCamera,
            };
            const command = {
                passes: [pass],
                debug: {
                    frame: tick.frame,
                    fps,
                    totalFrames: clock.totalFrames,
                },
                fog: fogState ? {
                    color: fogState.color,
                    near: fogState.near,
                    far: fogState.far,
                } : undefined,
            };
            try {
                await protocol.renderFrame(command);
            }
            catch (err) {
                throw new OrchestratorError('RENDER_FAILED', `Frame ${tick.frame} render failed: ${err.message}`, { frame: tick.frame, cause: err });
            }
            // Capture frame
            let captureResult;
            try {
                captureResult = await capture.capture();
            }
            catch (err) {
                throw new OrchestratorError('CAPTURE_FAILED', `Frame ${tick.frame} capture failed: ${err.message}`, { frame: tick.frame, cause: err });
            }
            // Write to FFmpeg
            try {
                await encoder.writeFrame(captureResult.data);
            }
            catch (err) {
                throw new OrchestratorError('ENCODE_FAILED', `Frame ${tick.frame} encode failed: ${err.message}`, { frame: tick.frame, cause: err });
            }
            // Progress callback
            if (this.config.onProgress) {
                const elapsedMs = performance.now() - renderStart;
                const framesComplete = tick.frame + 1;
                const progress = {
                    frame: tick.frame,
                    totalFrames: clock.totalFrames,
                    ratio: framesComplete / clock.totalFrames,
                    elapsedMs,
                    estimatedRemainingMs: tick.isLast ? 0 : (clock.totalFrames - framesComplete) * (elapsedMs / framesComplete),
                    throughputFps: framesComplete / (elapsedMs / 1000),
                    activeSceneIds: [sceneId],
                };
                try {
                    const callbackResult = this.config.onProgress(progress);
                    if (callbackResult === false) {
                        throw new OrchestratorError('CANCELLED', 'Render cancelled by onProgress callback');
                    }
                }
                catch (err) {
                    if (err instanceof OrchestratorError && err.code === 'CANCELLED') {
                        throw err;
                    }
                    throw new OrchestratorError('CANCELLED', 'Render cancelled by onProgress callback', { cause: err });
                }
            }
        }
        // Cleanup
        onerManager.dispose();
    }
    // ── Private helper methods ──
    /**
     * Determine which scenes are active at a given timestamp,
     * along with their opacity and camera state.
     */
    getActiveScenesForTimestamp(resolvedScenes, timestamp, tick) {
        const result = [];
        for (const resolved of resolvedScenes) {
            const { scene, startTime, endTime } = resolved;
            // Check if this scene's time range contains the timestamp
            // Use inclusive end for the very last frame of the composition
            const isInRange = tick.isLast
                ? (timestamp >= startTime && timestamp <= endTime + 0.0001)
                : (timestamp >= startTime && timestamp < endTime);
            if (!isInRange)
                continue;
            // Calculate opacity based on transitions
            let opacity = 1.0;
            // Check for dip_to_black fade-out
            if (scene.transition_out?.type === 'dip_to_black' && scene.transition_out.duration > 0) {
                const fadeOutStart = endTime - scene.transition_out.duration;
                if (timestamp >= fadeOutStart) {
                    const pOut = Math.min(1, Math.max(0, (timestamp - fadeOutStart) / scene.transition_out.duration));
                    opacity = 1 - pOut;
                }
            }
            // Check for dip_to_black fade-in
            if (scene.transition_in?.type === 'dip_to_black' && scene.transition_in.duration > 0) {
                const fadeInEnd = startTime + scene.transition_in.duration;
                if (timestamp < fadeInEnd) {
                    const pIn = Math.min(1, Math.max(0, (timestamp - startTime) / scene.transition_in.duration));
                    opacity = Math.min(opacity, pIn);
                }
            }
            // Compute camera state
            const camera = this.computeCameraState(resolved, timestamp);
            // Compute helper camera for debug visualization (if visualize_camera specified)
            let helperCamera;
            const vizCamera = scene.camera_params?.visualize_camera;
            if (vizCamera && this.config.cameraRegistry) {
                const vizPreset = this.config.cameraRegistry[vizCamera];
                if (vizPreset) {
                    const vizT = Math.max(0, Math.min(1, (timestamp - scene.start_time) / scene.duration));
                    const vizState = vizPreset.evaluate(vizT);
                    helperCamera = {
                        position: [vizState.position[0], vizState.position[1], vizState.position[2]],
                        lookAt: [vizState.lookAt[0], vizState.lookAt[1], vizState.lookAt[2]],
                        fov: vizState.fov,
                    };
                }
            }
            result.push({ resolved, opacity, camera, helperCamera });
        }
        // Handle crossfade transitions (D13)
        if (result.length === 2) {
            const [sceneA, sceneB] = result;
            const aScene = sceneA.resolved.scene;
            const bScene = sceneB.resolved.scene;
            const aEnd = sceneA.resolved.endTime;
            const bStart = sceneB.resolved.startTime;
            // Check if this is a crossfade overlap
            if (aScene.transition_out?.type === 'crossfade' &&
                bScene.transition_in?.type === 'crossfade' &&
                bStart < aEnd) {
                // Crossfade per D13: A at opacity 1.0, B at opacity p
                const overlapStart = bStart;
                const overlapEnd = aEnd;
                const overlapDuration = overlapEnd - overlapStart;
                const p = overlapDuration > 0
                    ? Math.min(1, Math.max(0, (timestamp - overlapStart) / overlapDuration))
                    : 1;
                sceneA.opacity = 1.0;
                sceneB.opacity = p;
            }
        }
        return result;
    }
    /**
     * Compute camera state for a scene at a given timestamp (D4).
     */
    computeCameraState(resolved, timestamp) {
        const { scene, cameraPreset } = resolved;
        // Compute per-scene normalized time
        const t = Math.max(0, Math.min(1, (timestamp - scene.start_time) / scene.duration));
        // Build CameraParams from manifest scene — pass ALL params to the preset
        const cameraParams = {};
        if (scene.camera_params) {
            Object.assign(cameraParams, scene.camera_params);
        }
        // Evaluate camera path
        const frameState = cameraPreset.evaluate(t, cameraParams);
        // Apply offset (D4)
        const position = [
            frameState.position[0],
            frameState.position[1],
            frameState.position[2],
        ];
        // Check for offset in camera_params
        const sceneParams = scene.camera_params;
        if (sceneParams?.offset) {
            position[0] += sceneParams.offset[0];
            position[1] += sceneParams.offset[1];
            position[2] += sceneParams.offset[2];
        }
        return {
            position,
            lookAt: [frameState.lookAt[0], frameState.lookAt[1], frameState.lookAt[2]],
            fov: frameState.fov,
        };
    }
    /**
     * Build SceneSetupConfig from a resolved scene (D5).
     */
    buildSceneSetupConfig(resolved, assetsDir) {
        const { scene, geometry } = resolved;
        const slots = {};
        for (const [slotName, planeRef] of Object.entries(scene.planes)) {
            const geoSlot = geometry.slots[slotName];
            if (!geoSlot)
                continue; // Unknown slots are ignored (validation already caught this)
            // Resolve position (D5: position_override replaces entirely)
            const position = planeRef.position_override
                ? [planeRef.position_override[0], planeRef.position_override[1], planeRef.position_override[2]]
                : [geoSlot.position[0], geoSlot.position[1], geoSlot.position[2]];
            // Resolve rotation (D5: rotation_override replaces entirely)
            const rotation = planeRef.rotation_override
                ? [planeRef.rotation_override[0], planeRef.rotation_override[1], planeRef.rotation_override[2]]
                : [geoSlot.rotation[0], geoSlot.rotation[1], geoSlot.rotation[2]];
            // Apply scale to size
            const scale = planeRef.scale ?? 1.0;
            const size = [geoSlot.size[0] * scale, geoSlot.size[1] * scale];
            // Resolve texture source path
            const textureSrc = this.resolveTextureSrc(planeRef.src, assetsDir);
            // Auto-compute cylinder height from camera frustum if applicable
            let cylinderConfig = geoSlot.cylinderConfig ? {
                radius: geoSlot.cylinderConfig.radius,
                height: geoSlot.cylinderConfig.height,
                segments: geoSlot.cylinderConfig.segments,
            } : undefined;
            if (geoSlot.meshType === 'cylinder' && cylinderConfig) {
                const required = computeMinCylinderExtents(cylinderConfig.radius, [resolved.cameraPreset]);
                if (required.requiredHeight > cylinderConfig.height) {
                    cylinderConfig = { ...cylinderConfig, height: required.requiredHeight };
                    // Also adjust size to match
                    size[1] = required.requiredHeight;
                    // Center the cylinder vertically to cover the required extents
                    position[1] = (required.requiredTop + required.requiredBottom) / 2;
                }
            }
            // Pass through sphereConfig if applicable (OBJ-204)
            const sphereConfig = geoSlot.sphereConfig ? {
                radius: geoSlot.sphereConfig.radius,
                widthSegments: geoSlot.sphereConfig.widthSegments,
                heightSegments: geoSlot.sphereConfig.heightSegments,
                phiStart: geoSlot.sphereConfig.phiStart,
                phiLength: geoSlot.sphereConfig.phiLength,
                thetaStart: geoSlot.sphereConfig.thetaStart,
                thetaLength: geoSlot.sphereConfig.thetaLength,
            } : undefined;
            slots[slotName] = {
                position,
                rotation,
                size,
                textureSrc,
                transparent: geoSlot.transparent,
                renderOrder: geoSlot.renderOrder,
                fogImmune: geoSlot.fogImmune,
                litMaterial: geoSlot.litMaterial,
                meshType: geoSlot.meshType,
                cylinderConfig,
                sphereConfig,
                displacementConfig: geoSlot.displacementConfig ? {
                    heightScale: geoSlot.displacementConfig.heightScale,
                    roughness: geoSlot.displacementConfig.roughness,
                    rockiness: geoSlot.displacementConfig.rockiness,
                    noiseScale: geoSlot.displacementConfig.noiseScale,
                    segments: geoSlot.displacementConfig.segments,
                    seed: geoSlot.displacementConfig.seed,
                    rimFogColor: geoSlot.displacementConfig.rimFogColor,
                    rimPower: geoSlot.displacementConfig.rimPower,
                    rimIntensity: geoSlot.displacementConfig.rimIntensity,
                } : undefined,
            };
        }
        return {
            sceneId: scene.id,
            slots,
            fog: geometry.fog ?? null,
            materialSide: this.config.materialSide,
        };
    }
    /**
     * Resolve a texture source path for the page (D8).
     */
    resolveTextureSrc(src, assetsDir) {
        // Protocol prefixes pass through
        if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
            return src;
        }
        // Resolve to absolute path
        const absPath = path.isAbsolute(src) ? src : path.resolve(assetsDir, src);
        // Convert to file:// URL for the page
        return `file://${absPath}`;
    }
    /**
     * Check if a scene is needed for any frame after the given timestamp.
     */
    isSceneNeededAfter(resolved, _allResolved, currentTimestamp, clock) {
        // The scene is needed if its end time is beyond the next frame's timestamp
        return resolved.endTime > currentTimestamp + clock.frameDuration * 0.5;
    }
    /**
     * Mux audio into the video file using FFmpeg (D6).
     */
    async muxAudio(videoPath, audioPath, outputPath, ffmpegPath) {
        const { spawn } = await import('node:child_process');
        const start = performance.now();
        return new Promise((resolve, reject) => {
            const args = [
                '-y',
                '-i', videoPath,
                '-i', audioPath,
                '-c:v', 'copy',
                '-c:a', 'aac',
                '-shortest',
                '-movflags', '+faststart',
                outputPath,
            ];
            const proc = spawn(ffmpegPath, args, {
                stdio: ['pipe', 'pipe', 'pipe'],
            });
            let stderr = '';
            proc.stderr?.on('data', (chunk) => {
                stderr += chunk.toString();
            });
            proc.on('error', (err) => {
                reject(new Error(`Audio mux failed to spawn: ${err.message}`));
            });
            proc.on('close', (code) => {
                if (code === 0) {
                    resolve({
                        outputPath,
                        durationMs: performance.now() - start,
                    });
                }
                else {
                    reject(new Error(`Audio mux FFmpeg exited with code ${code}: ${stderr.slice(-500)}`));
                }
            });
        });
    }
}
// ────────────────────────────────────────────
// Convenience Function
// ────────────────────────────────────────────
export async function renderFromFile(manifestPath, registry, geometryRegistry, cameraRegistry, options) {
    // Load and validate manifest from file (Phase 1)
    const result = await loadManifestFromFile(manifestPath, registry);
    if (!result.success) {
        throw new OrchestratorError('MANIFEST_INVALID', `Manifest file validation failed`, { validationErrors: result.errors });
    }
    const orchestrator = new Orchestrator({
        manifest: result.manifest,
        registry,
        geometryRegistry,
        cameraRegistry,
        skipValidation: true, // Already validated by loadManifestFromFile
        ...options,
    });
    return orchestrator.render();
}
//# sourceMappingURL=orchestrator.js.map