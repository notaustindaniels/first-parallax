/**
 * OBJ-009 — PuppeteerBridge: Puppeteer lifecycle manager.
 *
 * Launches headless Chromium, loads the depthkit page shell (OBJ-010),
 * provides evaluate() primitive for downstream protocols (OBJ-011),
 * and captures rendered frames as PNG buffers via page.screenshot().
 *
 * The bridge is the enforcement mechanism for the virtualized clock (C-03):
 * it never uses requestAnimationFrame or wall-clock timing. The caller
 * (orchestrator, OBJ-035) controls when each frame is rendered.
 */
import type { Page } from 'puppeteer';
/**
 * Configuration for launching the PuppeteerBridge.
 */
export interface PuppeteerBridgeConfig {
    /** Viewport width in pixels. Must be a positive integer. */
    width: number;
    /** Viewport height in pixels. Must be a positive integer. */
    height: number;
    /**
     * Absolute path to the built page directory containing index.html
     * and scene-renderer.js.
     *
     * Default: resolved relative to this module's location —
     * path.resolve(bridgeDir, '../page') where bridgeDir is derived from
     * import.meta.url via fileURLToPath.
     */
    pagePath?: string;
    /**
     * Headless mode. Default: true.
     * Set to false for debugging (opens visible browser window).
     */
    headless?: boolean;
    /**
     * Path to a custom Chromium/Chrome executable.
     * If not provided, uses Puppeteer's bundled Chromium.
     */
    executablePath?: string;
    /**
     * Enable GPU-accelerated rendering. Default: false.
     *
     * When false (default): adds --disable-gpu and related flags
     * for software rendering via SwiftShader (C-11 compliance).
     *
     * When true: omits GPU-disabling flags, allowing hardware
     * acceleration when available.
     */
    gpu?: boolean;
    /**
     * Additional Chromium launch arguments.
     * Appended after the bridge's default arguments.
     */
    extraArgs?: string[];
    /**
     * Forward page console.log messages to Node's stdout.
     * Default: false.
     */
    debug?: boolean;
}
/**
 * Manages the Puppeteer lifecycle for depthkit's rendering pipeline.
 */
export declare class PuppeteerBridge {
    private _config;
    private _browser;
    private _page;
    private _launched;
    private _pageError;
    private _userDataDir;
    constructor(config: PuppeteerBridgeConfig);
    /**
     * Launch headless Chromium, create a page, set viewport, and load
     * the depthkit page shell (index.html).
     */
    launch(): Promise<void>;
    /**
     * Execute a function in the browser page context.
     */
    evaluate<T>(pageFunction: string | ((...args: any[]) => T), ...args: any[]): Promise<T>;
    /**
     * Capture the current state of the page viewport as a PNG buffer.
     *
     * Extracts the canvas content via page.evaluate() + canvas.toDataURL().
     * This approach is used because Page.captureScreenshot CDP command can
     * hang in Chrome's new headless mode on some platforms. The evaluate
     * approach is reliable and fast since the canvas already has
     * preserveDrawingBuffer=true (set by OBJ-010's renderer init).
     *
     * For future HUD layer support, the page-side code would composite
     * HTML elements onto the canvas before capture, or this method could
     * be extended to use page.screenshot() when available.
     */
    captureFrame(): Promise<Buffer>;
    /**
     * Close the browser and release all resources.
     * Idempotent — safe to call multiple times.
     */
    close(): Promise<void>;
    /**
     * Whether the bridge has been launched and is ready.
     */
    get isLaunched(): boolean;
    /**
     * The underlying Puppeteer Page instance.
     * null before launch() or after close().
     */
    get page(): Page | null;
}
//# sourceMappingURL=puppeteer-bridge.d.ts.map