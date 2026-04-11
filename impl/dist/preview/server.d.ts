/**
 * Browser preview mode — localhost server with real-time requestAnimationFrame
 * playback for human operators.
 *
 * OBJ-082: A --preview CLI flag that serves the Three.js page on localhost
 * for interactive preview of camera motions before committing to a full render.
 * The LLM can't use it, but the human operator can. Addresses OQ-05.
 *
 * This module does NOT use Puppeteer, FFmpeg, or frame capture — it serves
 * files for the human's browser, not headless Chromium.
 *
 * @module
 */
import type { Express } from 'express';
import * as http from 'node:http';
import type { Manifest } from '../manifest/schema.js';
/**
 * Configuration for creating a preview server.
 */
export interface PreviewConfig {
    /** The validated manifest to preview. */
    manifest: Manifest;
    /** HTTP server port. 0 for auto-assign. Default: 3000. */
    port: number;
    /** Base directory for resolving relative image paths. Default: process.cwd(). */
    assetsDir: string;
    /** Whether to open the preview in the default browser. Default: false. */
    open: boolean;
}
/**
 * A preview server instance for real-time Three.js scene preview.
 */
export interface PreviewServer {
    /** The Express application. */
    app: Express;
    /** The underlying HTTP server (null before listen). */
    httpServer: http.Server;
    /** Start listening. Returns a promise resolving with the actual port. */
    listen(): Promise<number>;
    /** Gracefully shut down the server. Idempotent. */
    close(): Promise<void>;
    /** The port the server is listening on (0 before listen, actual port after). */
    port: number;
}
/**
 * Create a preview server instance.
 *
 * @param config - Preview configuration (manifest must be pre-validated).
 * @returns PreviewServer instance.
 */
export declare function createPreviewServer(config: Partial<PreviewConfig> & {
    manifest: Manifest;
}): PreviewServer;
/**
 * Validates the manifest, starts a preview server, and prints the URL.
 *
 * @param manifest - Raw manifest to validate and preview.
 * @param port - Port to listen on (0 for auto-assign). Default: 3000.
 * @param openBrowser - Whether to attempt opening in default browser.
 */
export declare function startPreview(manifest: unknown, port?: number, openBrowser?: boolean): Promise<void>;
//# sourceMappingURL=server.d.ts.map