// src/engine/page-protocol.ts
// OBJ-011 — PageProtocol: High-level protocol client for communicating with
// the depthkit page running in headless Chromium.

import type { PuppeteerBridge } from './puppeteer-bridge.js';
import type {
  PageInitConfig,
  RendererInfo,
  SceneSetupConfig,
  SceneSetupResult,
  RenderFrameCommand,
  SceneTeardownResult,
  PageErrorInfo,
  HUDLayerConfig,
} from './protocol-types.js';

/**
 * Error thrown by PageProtocol methods when a page-side error occurs.
 * Wraps the structured PageErrorInfo from the page.
 */
export class PageProtocolError extends Error {
  /** Structured error code from the page. */
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(info: PageErrorInfo) {
    super(info.message);
    this.code = info.code;
    this.details = info.details;
    this.name = 'PageProtocolError';
    // Fix prototype chain for instanceof checks
    Object.setPrototypeOf(this, PageProtocolError.prototype);
  }
}

/**
 * Attempts to parse a PageErrorInfo from an error thrown by page.evaluate().
 * Page-side code throws errors with JSON-encoded PageErrorInfo as the message.
 */
function tryParsePageError(err: unknown): PageErrorInfo | null {
  if (!(err instanceof Error)) return null;
  const msg = err.message;

  // Puppeteer wraps page errors; the actual message may be prefixed
  // Try to find JSON in the error message
  try {
    // Direct JSON parse
    const parsed = JSON.parse(msg);
    if (parsed && typeof parsed.code === 'string' && typeof parsed.message === 'string') {
      return parsed as PageErrorInfo;
    }
  } catch {
    // Not direct JSON
  }

  // Try to extract JSON from Puppeteer's error format:
  // "Evaluation failed: Error: {json}"
  const jsonMatch = msg.match(/\{[\s\S]*"code"[\s\S]*"message"[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed && typeof parsed.code === 'string' && typeof parsed.message === 'string') {
        return parsed as PageErrorInfo;
      }
    } catch {
      // Not valid JSON
    }
  }

  return null;
}

/**
 * Wraps a bridge.evaluate() call and converts page-side errors
 * into PageProtocolError instances.
 */
async function protocolEvaluate<T>(
  bridge: PuppeteerBridge,
  pageFunction: string | ((...args: any[]) => T),
  ...args: any[]
): Promise<T> {
  try {
    return await bridge.evaluate(pageFunction, ...args);
  } catch (err: unknown) {
    const pageError = tryParsePageError(err);
    if (pageError) {
      throw new PageProtocolError(pageError);
    }
    // Re-throw non-protocol errors (bridge errors, etc.)
    throw err;
  }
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
export class PageProtocol {
  private bridge: PuppeteerBridge;

  constructor(bridge: PuppeteerBridge) {
    this.bridge = bridge;
  }

  /**
   * Initialize the Three.js renderer on the page.
   */
  async initialize(config: PageInitConfig): Promise<RendererInfo> {
    return protocolEvaluate(this.bridge, (cfg: PageInitConfig) => {
      const dk = (window as any).depthkit;
      if (!dk) {
        throw new Error(JSON.stringify({
          code: 'NOT_INITIALIZED',
          message: 'depthkit not available on page',
        }));
      }
      if (dk.isInitialized()) {
        throw new Error(JSON.stringify({
          code: 'ALREADY_INITIALIZED',
          message: 'depthkit is already initialized. Call dispose() first.',
        }));
      }
      dk.init(cfg);
      return dk.getRendererInfo();
    }, config);
  }

  /**
   * Set up a scene on the page.
   */
  async setupScene(config: SceneSetupConfig): Promise<SceneSetupResult> {
    return protocolEvaluate(this.bridge, async (cfg: SceneSetupConfig) => {
      const dk = (window as any).depthkit;
      if (!dk || !dk.isInitialized()) {
        throw new Error(JSON.stringify({
          code: 'NOT_INITIALIZED',
          message: 'depthkit not initialized. Call init() first.',
        }));
      }
      return dk.setupScene(cfg);
    }, config);
  }

  /**
   * Render a single output frame with one or more passes.
   */
  async renderFrame(command: RenderFrameCommand): Promise<void> {
    return protocolEvaluate(this.bridge, async (cmd: RenderFrameCommand) => {
      const dk = (window as any).depthkit;
      if (!dk || !dk.isInitialized()) {
        throw new Error(JSON.stringify({
          code: 'NOT_INITIALIZED',
          message: 'depthkit not initialized. Call init() first.',
        }));
      }
      return dk.renderComposite(cmd);
    }, command);
  }

  /**
   * Tear down a scene.
   */
  async teardownScene(sceneId: string): Promise<SceneTeardownResult> {
    return protocolEvaluate(this.bridge, async (id: string) => {
      const dk = (window as any).depthkit;
      if (!dk || !dk.isInitialized()) {
        throw new Error(JSON.stringify({
          code: 'NOT_INITIALIZED',
          message: 'depthkit not initialized. Call init() first.',
        }));
      }
      return dk.teardownScene(id);
    }, sceneId);
  }

  /**
   * Get renderer diagnostic info from the page.
   * Works both before and after init().
   */
  async getRendererInfo(): Promise<RendererInfo> {
    return this.bridge.evaluate(() => {
      const dk = (window as any).depthkit;
      if (!dk) {
        return {
          initialized: false,
          canvasSize: [0, 0],
          webglVersion: '',
          vendor: 'unknown',
          gpuRenderer: 'unknown',
          maxTextureSize: 0,
          antialias: false,
        };
      }
      return dk.getRendererInfo();
    });
  }

  /**
   * Dispose the Three.js renderer and all scene resources.
   * Idempotent — safe to call when not initialized.
   */
  async dispose(): Promise<void> {
    await this.bridge.evaluate(async () => {
      const dk = (window as any).depthkit;
      if (!dk) return;
      if (dk.disposeAll) {
        await dk.disposeAll();
      } else if (dk.isInitialized()) {
        dk.dispose();
      }
    });
  }

  /**
   * Returns the list of currently active scene IDs on the page.
   */
  async getActiveSceneIds(): Promise<string[]> {
    return this.bridge.evaluate(() => {
      const dk = (window as any).depthkit;
      if (!dk || !dk.getActiveSceneIds) return [];
      return dk.getActiveSceneIds();
    });
  }

  // ──────────────────────────────────────────────────────────
  // OBJ-043: HUD layer protocol methods
  // ──────────────────────────────────────────────────────────

  /**
   * Set up HUD overlay elements on the page.
   * Tears down any existing HUD before setting up the new one.
   */
  async setupHUD(config: HUDLayerConfig): Promise<void> {
    return protocolEvaluate(this.bridge, (cfg: HUDLayerConfig) => {
      const dk = (window as any).depthkit;
      if (!dk || !dk.isInitialized()) {
        throw new Error(JSON.stringify({
          code: 'NOT_INITIALIZED',
          message: 'depthkit not initialized. Call init() first.',
        }));
      }
      dk.setupHUD(cfg);
    }, config);
  }

  /**
   * Tear down all HUD elements from the page.
   * Idempotent — safe to call when no HUD exists.
   */
  async teardownHUD(): Promise<void> {
    await this.bridge.evaluate(() => {
      const dk = (window as any).depthkit;
      if (!dk) return;
      dk.teardownHUD();
    });
  }

  /**
   * Update a single HUD element's opacity and/or content.
   */
  async updateHUDElement(elementId: string, updates: { opacity?: number; content?: string }): Promise<void> {
    return protocolEvaluate(this.bridge, (id: string, upd: { opacity?: number; content?: string }) => {
      const dk = (window as any).depthkit;
      if (!dk) return;
      dk.updateHUDElement(id, upd);
    }, elementId, updates);
  }
}
