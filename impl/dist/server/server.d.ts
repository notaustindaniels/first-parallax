/**
 * Express HTTP server for the depthkit rendering engine.
 *
 * OBJ-055: n8n-compatible HTTP interface wrapping the depthkit Library API.
 * POST endpoint accepts topic and duration, returns job ID.
 * Poll endpoint returns job status (queued/rendering/complete/failed).
 * Download endpoint returns MP4.
 *
 * @module
 */
import type { Express } from 'express';
import * as http from 'node:http';
import type { ServerConfig } from './types.js';
import { JobQueue } from './job-queue.js';
/**
 * A depthkit HTTP server instance.
 */
export interface DepthkitServer {
    /** The Express application. */
    app: Express;
    /** The underlying HTTP server. */
    httpServer: http.Server;
    /** The job queue. */
    queue: JobQueue;
    /** Start listening. Returns a promise that resolves when listening. */
    listen(): Promise<{
        port: number;
        host: string;
    }>;
    /** Gracefully shut down. Waits for in-progress renders, then closes. */
    close(): Promise<void>;
    /** The port the server is listening on (available after listen()). */
    port: number;
}
/**
 * Create a depthkit HTTP server instance.
 *
 * @param config - Server configuration.
 * @returns A server instance with listen() and close() methods.
 */
export declare function createServer(config?: ServerConfig): DepthkitServer;
//# sourceMappingURL=server.d.ts.map