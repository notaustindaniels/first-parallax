import type { PuppeteerBridge } from './puppeteer-bridge.js';
import type { PageInitConfig, RendererInfo, SceneSetupConfig, SceneSetupResult, RenderFrameCommand, SceneTeardownResult, PageErrorInfo, HUDLayerConfig } from './protocol-types.js';
/**
 * Error thrown by PageProtocol methods when a page-side error occurs.
 * Wraps the structured PageErrorInfo from the page.
 */
export declare class PageProtocolError extends Error {
    /** Structured error code from the page. */
    readonly code: string;
    readonly details?: Record<string, unknown>;
    constructor(info: PageErrorInfo);
}
/**
 * High-level protocol client for communicating with the depthkit
 * page running in headless Chromium.
 *
 * Wraps PuppeteerBridge.evaluate() with typed, domain-specific
 * commands. Each method corresponds to one protocol operation.
 *
 * The PageProtocol does NOT own the PuppeteerBridge lifecycle —
 * the caller (OBJ-035 orchestrator) creates the bridge, calls
 * bridge.launch(), then creates PageProtocol with the bridge.
 */
export declare class PageProtocol {
    private bridge;
    constructor(bridge: PuppeteerBridge);
    /**
     * Initialize the Three.js renderer on the page.
     */
    initialize(config: PageInitConfig): Promise<RendererInfo>;
    /**
     * Set up a scene on the page.
     */
    setupScene(config: SceneSetupConfig): Promise<SceneSetupResult>;
    /**
     * Render a single output frame with one or more passes.
     */
    renderFrame(command: RenderFrameCommand): Promise<void>;
    /**
     * Tear down a scene.
     */
    teardownScene(sceneId: string): Promise<SceneTeardownResult>;
    /**
     * Get renderer diagnostic info from the page.
     * Works both before and after init().
     */
    getRendererInfo(): Promise<RendererInfo>;
    /**
     * Dispose the Three.js renderer and all scene resources.
     * Idempotent — safe to call when not initialized.
     */
    dispose(): Promise<void>;
    /**
     * Returns the list of currently active scene IDs on the page.
     */
    getActiveSceneIds(): Promise<string[]>;
    /**
     * Set up HUD overlay elements on the page.
     * Tears down any existing HUD before setting up the new one.
     */
    setupHUD(config: HUDLayerConfig): Promise<void>;
    /**
     * Tear down all HUD elements from the page.
     * Idempotent — safe to call when no HUD exists.
     */
    teardownHUD(): Promise<void>;
    /**
     * Update a single HUD element's opacity and/or content.
     */
    updateHUDElement(elementId: string, updates: {
        opacity?: number;
        content?: string;
    }): Promise<void>;
}
//# sourceMappingURL=page-protocol.d.ts.map