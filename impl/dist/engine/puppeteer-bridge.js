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
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import puppeteer from 'puppeteer';
// Resolve default pagePath relative to this module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PAGE_PATH = path.resolve(__dirname, '../page');
/**
 * Manages the Puppeteer lifecycle for depthkit's rendering pipeline.
 */
export class PuppeteerBridge {
    _config;
    _browser = null;
    _page = null;
    _launched = false;
    _pageError = null;
    _userDataDir = null;
    constructor(config) {
        const { width, height } = config;
        // Validate width and height are positive integers
        if (!Number.isInteger(width) || !Number.isInteger(height) ||
            width <= 0 || height <= 0) {
            throw new RangeError(`width and height must be positive integers, got width=${width}, height=${height}`);
        }
        this._config = {
            width,
            height,
            pagePath: config.pagePath ?? DEFAULT_PAGE_PATH,
            headless: config.headless ?? true,
            executablePath: config.executablePath,
            gpu: config.gpu ?? false,
            extraArgs: config.extraArgs ?? [],
            debug: config.debug ?? false,
        };
    }
    /**
     * Launch headless Chromium, create a page, set viewport, and load
     * the depthkit page shell (index.html).
     */
    async launch() {
        if (this._launched) {
            throw new Error('PuppeteerBridge: already launched. Call close() first.');
        }
        // Verify pagePath exists and contains index.html
        const pagePath = this._config.pagePath;
        const indexPath = path.join(pagePath, 'index.html');
        if (!fs.existsSync(indexPath)) {
            throw new Error(`PuppeteerBridge: page not found at ${pagePath}. Run 'npm run build' first.`);
        }
        // Build Chromium launch args
        const args = [
            '--disable-dev-shm-usage',
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--hide-scrollbars',
            '--mute-audio',
            '--allow-file-access-from-files',
        ];
        if (!this._config.gpu) {
            args.push('--disable-gpu');
        }
        // Append user extra args
        args.push(...this._config.extraArgs);
        // Create a unique user data dir to fully isolate from any running Chrome
        // instance (including the user's regular Chrome browser). This prevents
        // Chrome's SingletonSocket/ProcessSingleton mechanism from conflicting.
        const uniqueId = crypto.randomUUID();
        const userDataDir = path.join(os.tmpdir(), `depthkit-chrome-${uniqueId}`);
        fs.mkdirSync(userDataDir, { recursive: true });
        this._userDataDir = userDataDir;
        // Launch browser
        const launchOptions = {
            headless: this._config.headless,
            args,
            userDataDir,
            protocolTimeout: 60_000, // 60s timeout for CDP commands (screenshot, evaluate)
        };
        if (this._config.executablePath) {
            launchOptions.executablePath = this._config.executablePath;
        }
        this._browser = await puppeteer.launch(launchOptions);
        this._page = await this._browser.newPage();
        // Set viewport with deviceScaleFactor=1
        await this._page.setViewport({
            width: this._config.width,
            height: this._config.height,
            deviceScaleFactor: 1,
        });
        // Register pageerror listener to surface uncaught page errors
        this._pageError = null;
        this._page.on('pageerror', (err) => {
            if (!this._pageError) {
                this._pageError = err instanceof Error ? err : new Error(String(err));
            }
        });
        // Debug mode: forward page console
        if (this._config.debug) {
            this._page.on('console', (msg) => {
                const type = msg.type();
                const text = msg.text();
                console.log(`[depthkit:page] [${type}] ${text}`);
            });
        }
        // Load the page via file:// protocol
        const fileUrl = `file://${indexPath}`;
        await this._page.goto(fileUrl, { waitUntil: 'load' });
        // Verify window.depthkit is defined
        const hasDepthkit = await this._page.evaluate(() => {
            return typeof window.depthkit === 'object' && window.depthkit !== null;
        });
        if (!hasDepthkit) {
            // Cleanup
            await this._browser.close();
            this._browser = null;
            this._page = null;
            throw new Error('PuppeteerBridge: window.depthkit not found. The page bundle may be corrupt.');
        }
        this._launched = true;
    }
    /**
     * Execute a function in the browser page context.
     */
    async evaluate(pageFunction, ...args) {
        if (!this._launched || !this._page) {
            throw new Error('PuppeteerBridge: not launched. Call launch() first.');
        }
        // Check for stored page error
        if (this._pageError) {
            throw new Error(`PuppeteerBridge: page crashed with uncaught error: ${this._pageError.message}`);
        }
        return this._page.evaluate(pageFunction, ...args);
    }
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
    async captureFrame() {
        if (!this._launched || !this._page) {
            throw new Error('PuppeteerBridge: not launched. Call launch() first.');
        }
        // Check for stored page error
        if (this._pageError) {
            throw new Error(`PuppeteerBridge: page crashed with uncaught error: ${this._pageError.message}`);
        }
        const dataUrl = await this._page.evaluate(() => {
            // Find the depthkit canvas or any canvas on the page
            const canvas = (document.getElementById('depthkit-canvas')
                || document.querySelector('canvas'));
            if (canvas) {
                return canvas.toDataURL('image/png');
            }
            throw new Error('No canvas element found for frame capture');
        });
        // Strip the data:image/png;base64, prefix and decode
        const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
        return Buffer.from(base64Data, 'base64');
    }
    /**
     * Close the browser and release all resources.
     * Idempotent — safe to call multiple times.
     */
    async close() {
        if (this._browser) {
            try {
                await this._browser.close();
            }
            catch {
                // Ignore errors during close
            }
        }
        // Clean up the temporary user data directory
        if (this._userDataDir) {
            try {
                fs.rmSync(this._userDataDir, { recursive: true, force: true });
            }
            catch {
                // Best-effort cleanup
            }
            this._userDataDir = null;
        }
        this._browser = null;
        this._page = null;
        this._launched = false;
        this._pageError = null;
    }
    /**
     * Whether the bridge has been launched and is ready.
     */
    get isLaunched() {
        return this._launched;
    }
    /**
     * The underlying Puppeteer Page instance.
     * null before launch() or after close().
     */
    get page() {
        return this._page;
    }
}
//# sourceMappingURL=puppeteer-bridge.js.map