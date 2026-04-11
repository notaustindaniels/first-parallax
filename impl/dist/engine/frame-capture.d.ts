/**
 * OBJ-012 — FrameCapture: Configurable frame capture service for the
 * depthkit rendering pipeline.
 *
 * Sits between OBJ-011's renderFrame() (which renders a frame to the page)
 * and OBJ-013's writeFrame() (which pipes the buffer to FFmpeg). The
 * orchestrator (OBJ-035) calls capture() after each renderFrame() to
 * extract the rendered pixels.
 *
 * Two capture strategies:
 * - 'viewport-png': CDP Page.captureScreenshot (captures full viewport including HUD)
 * - 'canvas-png': canvas.toDataURL() (captures WebGL canvas only)
 *
 * The FrameCapture does NOT own the PuppeteerBridge lifecycle (D3).
 * The caller (OBJ-035 orchestrator) creates the bridge, launches it,
 * then creates FrameCapture with the bridge reference.
 */
import type { PuppeteerBridge } from './puppeteer-bridge.js';
/**
 * Capture strategy determines both the capture mechanism and the
 * output buffer format.
 *
 * - 'viewport-png': CDP Page.captureScreenshot with optimizeForSpeed.
 *   Captures the full composited viewport — the WebGL canvas plus
 *   any HTML/CSS elements layered on top (HUD layers per OBJ-043).
 *   Output is a PNG-encoded Buffer. This is the production default.
 *   Does NOT require preserveDrawingBuffer on the WebGLRenderer.
 *
 * - 'canvas-png': Extracts the canvas content via page.evaluate()
 *   calling canvas.toDataURL('image/png'). Captures only the WebGL
 *   canvas — HTML overlays are NOT included. Output is a PNG-encoded
 *   Buffer (base64-decoded from toDataURL result). Useful for
 *   canvas-only capture when HUD layers are absent and for testing.
 *   REQUIRES preserveDrawingBuffer: true on the WebGLRenderer
 *   (OBJ-010 D3 — this is OBJ-010's default).
 */
export type CaptureStrategy = 'viewport-png' | 'canvas-png';
/**
 * Configuration for the FrameCapture service.
 */
export interface FrameCaptureConfig {
    /**
     * Capture strategy. Default: 'viewport-png'.
     * See CaptureStrategy documentation for trade-offs.
     */
    strategy?: CaptureStrategy;
    /**
     * The CSS selector of the canvas element on the page.
     * Required for 'canvas-png' strategy.
     * Ignored for 'viewport-png' (captures full viewport).
     * Default: '#depthkit-canvas' (matches OBJ-010's page shell).
     */
    canvasSelector?: string;
}
/**
 * Result of a single frame capture.
 */
export interface CaptureResult {
    /** The captured pixel data as a PNG-encoded Buffer. */
    data: Buffer;
    /**
     * The format of the data buffer. Always 'png' in V1.
     * Present for forward compatibility if raw formats are
     * added in the future.
     */
    format: 'png';
    /** Frame width in pixels. */
    width: number;
    /** Frame height in pixels. */
    height: number;
    /** Time taken for this capture in milliseconds (via performance.now()). */
    captureMs: number;
}
/**
 * Aggregate capture statistics for performance monitoring.
 */
export interface CaptureStats {
    /** Total number of frames captured. */
    captureCount: number;
    /** Total capture time across all frames in milliseconds. */
    totalCaptureMs: number;
    /** Average capture time per frame in milliseconds. 0 if no captures. */
    averageCaptureMs: number;
    /** Minimum capture time across all frames. Infinity if no captures. */
    minCaptureMs: number;
    /** Maximum capture time across all frames. 0 if no captures. */
    maxCaptureMs: number;
    /** The configured strategy. */
    strategy: CaptureStrategy;
}
/**
 * Error codes for frame capture failures.
 */
export type FrameCaptureErrorCode = 'BRIDGE_NOT_LAUNCHED' | 'CANVAS_NOT_FOUND' | 'WEBGL_CONTEXT_LOST' | 'CAPTURE_FAILED' | 'INVALID_BUFFER';
/**
 * Error class for frame capture failures.
 */
export declare class FrameCaptureError extends Error {
    /** Error category for programmatic handling. */
    readonly code: FrameCaptureErrorCode;
    readonly details?: Record<string, unknown>;
    constructor(code: FrameCaptureErrorCode, message: string, details?: Record<string, unknown>);
}
/**
 * Configurable frame capture service for the depthkit rendering pipeline.
 *
 * Usage:
 *   const bridge = new PuppeteerBridge({ width: 1920, height: 1080 });
 *   await bridge.launch();
 *   const capture = new FrameCapture(bridge);
 *   // ... render frames via PageProtocol ...
 *   const result = await capture.capture();
 *   await encoder.writeFrame(result.data);
 *   // ... after all frames ...
 *   console.log(capture.getStats());
 */
export declare class FrameCapture {
    private _bridge;
    private _strategy;
    private _canvasSelector;
    private _width;
    private _height;
    private _cdpPageRef;
    private _captureCount;
    private _totalCaptureMs;
    private _minCaptureMs;
    private _maxCaptureMs;
    constructor(bridge: PuppeteerBridge, config?: FrameCaptureConfig);
    /**
     * Capture the current state of the page as a PNG pixel buffer.
     *
     * The caller must ensure a frame has been rendered (via
     * PageProtocol.renderFrame()) before calling capture().
     * This method captures whatever is currently displayed.
     *
     * @returns CaptureResult with the PNG pixel buffer and metadata.
     * @throws FrameCaptureError with appropriate code on failure.
     */
    capture(): Promise<CaptureResult>;
    /**
     * Capture the full viewport as PNG, including HTML/CSS overlays (D1).
     *
     * Uses a page-side compositing approach:
     * 1. Creates a temporary 2D canvas matching the viewport size
     * 2. Draws the WebGL canvas content (3D scene)
     * 3. Draws any positioned HTML overlay elements on top
     * 4. Returns the composite as a base64 PNG
     *
     * This approach works reliably in all Chrome headless modes, unlike
     * CDP Page.captureScreenshot which hangs in Chrome's new headless
     * mode on some platforms (documented in OBJ-009).
     *
     * CDPSession staleness detection (D4): tracks the page reference.
     * If the bridge is closed and re-launched, the page reference
     * changes and capture automatically uses the new page.
     */
    private _captureViewportPng;
    /**
     * Capture via canvas.toDataURL() (canvas-only, no HUD).
     * Uses bridge.evaluate() to access the canvas element.
     * Requires preserveDrawingBuffer: true on the WebGLRenderer.
     */
    private _captureCanvasPng;
    /**
     * Returns aggregate capture statistics.
     * Statistics accumulate over the lifetime of this FrameCapture instance.
     */
    getStats(): CaptureStats;
    /**
     * Resets capture statistics to zero.
     */
    resetStats(): void;
    /**
     * The resolved capture strategy.
     */
    get strategy(): CaptureStrategy;
    /**
     * Width from the PuppeteerBridge config.
     */
    get width(): number;
    /**
     * Height from the PuppeteerBridge config.
     */
    get height(): number;
}
//# sourceMappingURL=frame-capture.d.ts.map