/**
 * OBJ-049 — Software Rendering Configuration
 *
 * Resolves supplementary Chromium launch arguments for software or
 * hardware-accelerated WebGL rendering, probes the active WebGL backend
 * after launch, and validates that the backend meets depthkit's minimum
 * requirements. Enforces C-11 (engine must render correctly with software
 * WebGL / SwiftShader, without GPU passthrough) while providing an opt-in
 * path to GPU acceleration when available.
 *
 * This module does NOT own the Puppeteer lifecycle — it produces
 * configuration that PuppeteerBridge (OBJ-009) consumes via its existing
 * `gpu` and `extraArgs` config, and provides post-launch validation.
 */
/**
 * Error thrown when WebGL validation fails after launch.
 */
export class WebGLValidationError extends Error {
    code;
    rendererInfo;
    constructor(code, message, rendererInfo) {
        super(message);
        this.code = code;
        this.rendererInfo = rendererInfo;
        this.name = 'WebGLValidationError';
        // Fix prototype chain for instanceof checks
        Object.setPrototypeOf(this, WebGLValidationError.prototype);
    }
}
// ────────────────────────────────────────────
// Arg Constants
// ────────────────────────────────────────────
/**
 * Supplementary baseline args that OBJ-009 does NOT add.
 * These prevent Chromium from throttling background pages,
 * which is critical for C-03 (deterministic virtualized timing).
 */
export const EXTRA_BASELINE_ARGS = Object.freeze([
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
]);
/**
 * Supplementary software-rendering args that OBJ-009 does NOT add.
 * OBJ-009 already adds --disable-gpu when gpu:false.
 */
export const EXTRA_SOFTWARE_ARGS = Object.freeze([
    '--use-gl=swiftshader',
    '--use-angle=swiftshader',
    '--disable-gpu-compositing',
]);
/**
 * Supplementary hardware-rendering args for GPU optimization.
 */
export const EXTRA_HARDWARE_ARGS = Object.freeze([
    '--enable-gpu-rasterization',
    '--enable-zero-copy',
    '--ignore-gpu-blocklist',
]);
// ────────────────────────────────────────────
// Software Renderer Detection
// ────────────────────────────────────────────
/** Software renderer keywords (case-insensitive). */
const SOFTWARE_RENDERER_KEYWORDS = ['swiftshader', 'llvmpipe', 'softpipe'];
/**
 * Detect whether a renderer string indicates software rendering.
 */
export function isSoftwareRendererString(renderer) {
    if (!renderer)
        return false;
    const lower = renderer.toLowerCase();
    return SOFTWARE_RENDERER_KEYWORDS.some(kw => lower.includes(kw));
}
// ────────────────────────────────────────────
// resolveRenderingConfig
// ────────────────────────────────────────────
/**
 * Resolve the supplementary Chromium args and bridge config
 * for a given GPU mode. Pure function — no I/O.
 */
export function resolveRenderingConfig(mode) {
    const isSoftware = mode === 'software';
    const resolvedMode = isSoftware ? 'software' : 'hardware';
    const bridgeGpu = !isSoftware;
    // Build extraArgs: baseline + mode-specific, as new arrays each call
    const modeArgs = isSoftware ? EXTRA_SOFTWARE_ARGS : EXTRA_HARDWARE_ARGS;
    const extraArgs = [...EXTRA_BASELINE_ARGS, ...modeArgs];
    return {
        resolvedMode,
        requestedMode: mode,
        bridgeGpu,
        extraArgs,
        gpuDetected: null,
    };
}
// ────────────────────────────────────────────
// probeWebGLRenderer
// ────────────────────────────────────────────
/**
 * Probe the WebGL rendering backend of a launched PuppeteerBridge.
 *
 * Creates a temporary <canvas> in the page, obtains a WebGL context
 * (tries WebGL2 first, falls back to WebGL1), queries debug info,
 * then removes the canvas.
 */
export async function probeWebGLRenderer(bridge) {
    if (!bridge.isLaunched) {
        throw new Error('PuppeteerBridge is not launched. Call bridge.launch() first.');
    }
    const rawInfo = await bridge.evaluate(() => {
        // Create temporary canvas
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        canvas.id = '__depthkit_probe_canvas__';
        document.body.appendChild(canvas);
        try {
            // Try WebGL2 first, fall back to WebGL1
            const gl = (canvas.getContext('webgl2') ||
                canvas.getContext('webgl') ||
                canvas.getContext('experimental-webgl'));
            if (!gl) {
                return { error: 'NO_WEBGL' };
            }
            // Get debug info
            const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
            const renderer = debugExt
                ? gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)
                : null;
            const vendor = debugExt
                ? gl.getParameter(debugExt.UNMASKED_VENDOR_WEBGL)
                : null;
            const version = gl.getParameter(gl.VERSION);
            const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
            const maxViewportDimsRaw = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
            const maxViewportDims = [
                maxViewportDimsRaw[0],
                maxViewportDimsRaw[1],
            ];
            return {
                renderer,
                vendor,
                version,
                maxTextureSize,
                maxViewportDims,
            };
        }
        finally {
            // Always remove the temporary canvas
            canvas.remove();
        }
    });
    // Handle error case
    if ('error' in rawInfo && rawInfo.error === 'NO_WEBGL') {
        throw new WebGLValidationError('NO_WEBGL', 'WebGL context could not be created in the browser page.');
    }
    const info = rawInfo;
    return {
        renderer: info.renderer,
        vendor: info.vendor,
        version: info.version,
        isSoftwareRenderer: isSoftwareRendererString(info.renderer),
        maxTextureSize: info.maxTextureSize,
        maxViewportDims: info.maxViewportDims,
    };
}
// ────────────────────────────────────────────
// validateWebGLCapabilities
// ────────────────────────────────────────────
/**
 * Validate that the WebGL backend meets depthkit's minimum
 * requirements for a given viewport size.
 */
export function validateWebGLCapabilities(info, viewportWidth, viewportHeight) {
    const [maxW, maxH] = info.maxViewportDims;
    if (viewportWidth > maxW || viewportHeight > maxH) {
        throw new WebGLValidationError('VIEWPORT_TOO_SMALL', `Requested viewport ${viewportWidth}x${viewportHeight} exceeds WebGL ` +
            `maxViewportDims ${maxW}x${maxH}.`, info);
    }
}
//# sourceMappingURL=rendering-config.js.map