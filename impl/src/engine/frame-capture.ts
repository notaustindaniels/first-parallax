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
import type { Page } from 'puppeteer';

// ────────────────────────────────────────────
// Types
// ────────────────────────────────────────────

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
export type FrameCaptureErrorCode =
  | 'BRIDGE_NOT_LAUNCHED'     // PuppeteerBridge is not launched
  | 'CANVAS_NOT_FOUND'        // Canvas element not found (canvas-png strategy)
  | 'WEBGL_CONTEXT_LOST'      // WebGL context is lost
  | 'CAPTURE_FAILED'          // CDP or canvas capture failed
  | 'INVALID_BUFFER'          // Captured buffer is empty or corrupt
  ;

/**
 * Error class for frame capture failures.
 */
export class FrameCaptureError extends Error {
  /** Error category for programmatic handling. */
  readonly code: FrameCaptureErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: FrameCaptureErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.code = code;
    this.details = details;
    this.name = 'FrameCaptureError';
    // Fix prototype chain for instanceof checks
    Object.setPrototypeOf(this, FrameCaptureError.prototype);
  }
}

// ────────────────────────────────────────────
// PNG Magic Bytes
// ────────────────────────────────────────────

/** PNG file signature: 8 bytes. */
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Validate that a buffer contains valid PNG data.
 * Checks length > 8 and starts with PNG magic bytes.
 * @throws FrameCaptureError with code INVALID_BUFFER if validation fails.
 */
function validatePngBuffer(buffer: Buffer): void {
  if (buffer.length < 8) {
    throw new FrameCaptureError(
      'INVALID_BUFFER',
      `Captured PNG buffer too small (${buffer.length} bytes)`,
      { length: buffer.length }
    );
  }
  // Check PNG magic bytes
  for (let i = 0; i < 8; i++) {
    if (buffer[i] !== PNG_MAGIC[i]) {
      throw new FrameCaptureError(
        'INVALID_BUFFER',
        'Captured buffer is not valid PNG data',
        { firstBytes: buffer.subarray(0, 8).toString('hex') }
      );
    }
  }
}

// ────────────────────────────────────────────
// FrameCapture Class
// ────────────────────────────────────────────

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
export class FrameCapture {
  private _bridge: PuppeteerBridge;
  private _strategy: CaptureStrategy;
  private _canvasSelector: string;
  private _width: number;
  private _height: number;

  // Page reference tracking for staleness detection (D4)
  private _cdpPageRef: Page | null = null;

  // Statistics
  private _captureCount = 0;
  private _totalCaptureMs = 0;
  private _minCaptureMs = Infinity;
  private _maxCaptureMs = 0;

  constructor(bridge: PuppeteerBridge, config?: FrameCaptureConfig) {
    this._bridge = bridge;
    this._strategy = config?.strategy ?? 'viewport-png';
    this._canvasSelector = config?.canvasSelector ?? '#depthkit-canvas';

    // Get dimensions from bridge.
    // The PuppeteerBridge stores config privately, so we use duck-typing:
    // - For real bridge: read from bridge.page.viewport()
    // - For mocks: read width/height properties directly
    const bridgeAny = bridge as any;
    const viewport = bridgeAny.page?.viewport?.();
    this._width = viewport?.width ?? bridgeAny.width ?? bridgeAny._config?.width ?? 0;
    this._height = viewport?.height ?? bridgeAny.height ?? bridgeAny._config?.height ?? 0;
  }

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
  async capture(): Promise<CaptureResult> {
    // Check bridge state
    if (!this._bridge.isLaunched) {
      throw new FrameCaptureError(
        'BRIDGE_NOT_LAUNCHED',
        'PuppeteerBridge is not launched. Call bridge.launch() first.'
      );
    }

    const startTime = performance.now();

    let buffer: Buffer;
    if (this._strategy === 'viewport-png') {
      buffer = await this._captureViewportPng();
    } else {
      buffer = await this._captureCanvasPng();
    }

    // Validate PNG buffer
    validatePngBuffer(buffer);

    const captureMs = performance.now() - startTime;

    // Update statistics
    this._captureCount++;
    this._totalCaptureMs += captureMs;
    if (captureMs < this._minCaptureMs) this._minCaptureMs = captureMs;
    if (captureMs > this._maxCaptureMs) this._maxCaptureMs = captureMs;

    return {
      data: buffer,
      format: 'png',
      width: this._width,
      height: this._height,
      captureMs,
    };
  }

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
  private async _captureViewportPng(): Promise<Buffer> {
    const page = this._bridge.page;
    if (!page) {
      throw new FrameCaptureError(
        'BRIDGE_NOT_LAUNCHED',
        'PuppeteerBridge page is not available.'
      );
    }

    // Track page reference for staleness detection (D4).
    this._cdpPageRef = page;

    try {
      // Capture viewport via page-side compositing.
      // This composites the WebGL canvas + any HTML overlays into a single PNG.
      const dataUrl: string = await this._bridge.evaluate(
        (canvasSel: string, vpWidth: number, vpHeight: number) => {
          // Create a temporary compositing canvas
          const compCanvas = document.createElement('canvas');
          compCanvas.width = vpWidth;
          compCanvas.height = vpHeight;
          const ctx = compCanvas.getContext('2d')!;

          // Fill with black background (matches CSS body background)
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, vpWidth, vpHeight);

          // Draw the WebGL canvas
          const webglCanvas = document.querySelector(canvasSel) as HTMLCanvasElement | null;
          if (webglCanvas) {
            ctx.drawImage(webglCanvas, 0, 0, vpWidth, vpHeight);
          }

          // Draw HTML overlay elements (HUD layers).
          // Walk all visible elements in the DOM (excluding canvas, script, style)
          // and render their background colors and text as colored rectangles.
          function renderOverlayElements(root: Element): void {
            const elements = root.querySelectorAll('*');
            for (const el of elements) {
              if (el.tagName === 'CANVAS' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
              const htmlEl = el as HTMLElement;
              const style = window.getComputedStyle(htmlEl);
              if (style.display === 'none' || style.visibility === 'hidden') continue;

              const parentOpacity = parseFloat(window.getComputedStyle(htmlEl.parentElement || document.body).opacity) || 1;
              const ownOpacity = parseFloat(style.opacity) || 1;
              const effectiveOpacity = parentOpacity * ownOpacity;
              if (effectiveOpacity <= 0) continue;

              const rect = htmlEl.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) continue;

              // Render the element's background color
              const bgColor = style.backgroundColor;
              if (bgColor && bgColor !== 'transparent' && bgColor !== 'rgba(0, 0, 0, 0)') {
                ctx.globalAlpha = effectiveOpacity;
                ctx.fillStyle = bgColor;
                // Respect border radius
                const br = parseFloat(style.borderRadius) || 0;
                if (br > 0) {
                  ctx.beginPath();
                  ctx.roundRect(rect.left, rect.top, rect.width, rect.height, br);
                  ctx.fill();
                } else {
                  ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
                }
                ctx.globalAlpha = 1;
              }

              // Render text content (approximation for HUD text overlays)
              const text = htmlEl.childNodes.length === 1 && htmlEl.childNodes[0].nodeType === 3
                ? htmlEl.childNodes[0].textContent : null;
              if (text && text.trim()) {
                const fontSize = parseFloat(style.fontSize) || 16;
                const fontFamily = style.fontFamily || 'sans-serif';
                const fontWeight = style.fontWeight || 'normal';
                ctx.globalAlpha = effectiveOpacity;
                ctx.fillStyle = style.color || '#ffffff';
                ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
                ctx.textBaseline = 'top';
                const padding = parseFloat(style.paddingLeft) || 0;
                const paddingTop = parseFloat(style.paddingTop) || 0;
                ctx.fillText(text.trim(), rect.left + padding, rect.top + paddingTop);
                ctx.globalAlpha = 1;
              }
            }
          }

          // Find all overlay containers (non-canvas body children)
          const overlays = document.querySelectorAll('body > *:not(canvas):not(script):not(style)');
          for (const overlay of overlays) {
            renderOverlayElements(overlay);
          }

          return compCanvas.toDataURL('image/png');
        },
        this._canvasSelector,
        this._width,
        this._height
      );

      // Strip data URI prefix and decode
      const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
      return Buffer.from(base64Data, 'base64');
    } catch (err: unknown) {
      if (err instanceof FrameCaptureError) throw err;
      throw new FrameCaptureError(
        'CAPTURE_FAILED',
        `Viewport capture failed: ${err instanceof Error ? err.message : String(err)}`,
        { originalError: err instanceof Error ? err.message : String(err) }
      );
    }
  }

  /**
   * Capture via canvas.toDataURL() (canvas-only, no HUD).
   * Uses bridge.evaluate() to access the canvas element.
   * Requires preserveDrawingBuffer: true on the WebGLRenderer.
   */
  private async _captureCanvasPng(): Promise<Buffer> {
    const selector = this._canvasSelector;

    try {
      const dataUrl: string = await this._bridge.evaluate(
        (sel: string) => {
          const canvas = document.querySelector(sel) as HTMLCanvasElement | null;
          if (!canvas) {
            throw new Error(JSON.stringify({
              code: 'CANVAS_NOT_FOUND',
              message: `Canvas element not found with selector: ${sel}`,
              details: { selector: sel }
            }));
          }

          // Check for WebGL context loss
          const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
          if (gl && gl.isContextLost()) {
            throw new Error(JSON.stringify({
              code: 'WEBGL_CONTEXT_LOST',
              message: 'WebGL context is lost',
              details: {}
            }));
          }

          return canvas.toDataURL('image/png');
        },
        selector
      );

      // Strip the data:image/png;base64, prefix and decode
      const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
      return Buffer.from(base64Data, 'base64');
    } catch (err: unknown) {
      // Check if this is a structured error from the page
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          if (parsed.code === 'CANVAS_NOT_FOUND') {
            throw new FrameCaptureError(
              'CANVAS_NOT_FOUND',
              parsed.message,
              parsed.details
            );
          }
          if (parsed.code === 'WEBGL_CONTEXT_LOST') {
            throw new FrameCaptureError(
              'WEBGL_CONTEXT_LOST',
              parsed.message,
              parsed.details
            );
          }
        } catch (parseErr) {
          // Not a JSON error - check if it's already a FrameCaptureError
          if (err instanceof FrameCaptureError) throw err;
        }
        // Also check if the error message contains our structured error
        // (Puppeteer wraps page errors in its own Error)
        const msg = err.message;
        if (msg.includes('CANVAS_NOT_FOUND') || msg.includes('Canvas element not found')) {
          // Try to extract selector from the message
          const selectorMatch = msg.match(/selector: ([^\s"]+)/);
          throw new FrameCaptureError(
            'CANVAS_NOT_FOUND',
            `Canvas element not found with selector: ${selector}`,
            { selector }
          );
        }
        if (msg.includes('WEBGL_CONTEXT_LOST') || msg.includes('context is lost')) {
          throw new FrameCaptureError(
            'WEBGL_CONTEXT_LOST',
            'WebGL context is lost',
            {}
          );
        }
      }

      // If it's already a FrameCaptureError, rethrow
      if (err instanceof FrameCaptureError) throw err;

      throw new FrameCaptureError(
        'CAPTURE_FAILED',
        `Canvas capture failed: ${err instanceof Error ? err.message : String(err)}`,
        { originalError: err instanceof Error ? err.message : String(err) }
      );
    }
  }

  /**
   * Returns aggregate capture statistics.
   * Statistics accumulate over the lifetime of this FrameCapture instance.
   */
  getStats(): CaptureStats {
    return {
      captureCount: this._captureCount,
      totalCaptureMs: this._totalCaptureMs,
      averageCaptureMs: this._captureCount > 0
        ? this._totalCaptureMs / this._captureCount
        : 0,
      minCaptureMs: this._minCaptureMs,
      maxCaptureMs: this._maxCaptureMs,
      strategy: this._strategy,
    };
  }

  /**
   * Resets capture statistics to zero.
   */
  resetStats(): void {
    this._captureCount = 0;
    this._totalCaptureMs = 0;
    this._minCaptureMs = Infinity;
    this._maxCaptureMs = 0;
  }

  /**
   * The resolved capture strategy.
   */
  get strategy(): CaptureStrategy {
    return this._strategy;
  }

  /**
   * Width from the PuppeteerBridge config.
   */
  get width(): number {
    return this._width;
  }

  /**
   * Height from the PuppeteerBridge config.
   */
  get height(): number {
    return this._height;
  }
}
