/**
 * Express route definitions for the depthkit HTTP server.
 *
 * OBJ-055: POST /jobs, GET /jobs/:id, GET /jobs/:id/download, GET /health, GET /jobs
 *
 * @module
 */
import { Router } from 'express';
import type { JobQueue } from './job-queue.js';
/**
 * Create the Express router with all depthkit API routes.
 */
export declare function createRoutes(queue: JobQueue, outputDir: string): Router;
//# sourceMappingURL=routes.d.ts.map