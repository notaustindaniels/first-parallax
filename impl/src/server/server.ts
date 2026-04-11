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

import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';

import { render } from '../api.js';
import type { RenderOptions } from '../api.js';
import type { ServerConfig, JobExecutor, JobProgress } from './types.js';
import type { Job } from './types.js';
import { JobQueue } from './job-queue.js';
import { createRoutes } from './routes.js';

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
  listen(): Promise<{ port: number; host: string }>;
  /** Gracefully shut down. Waits for in-progress renders, then closes. */
  close(): Promise<void>;
  /** The port the server is listening on (available after listen()). */
  port: number;
}

/**
 * Default executor that uses the depthkit render() function.
 */
function createDefaultExecutor(outputDir: string): JobExecutor {
  return async (job: Job, outputPath: string, onProgress: (p: JobProgress) => void) => {
    // For now, the default executor expects a manifest to be constructed externally.
    // In the full pipeline (OBJ-056/OBJ-057), manifest generation and asset
    // orchestration happen before render(). This executor is a placeholder that
    // demonstrates the render() integration pattern.
    //
    // To actually render, the caller must provide a custom executor or the
    // pipeline modules must be integrated.
    const manifestPath = path.join(outputDir, `${job.id}-manifest.json`);

    // Check if a manifest file exists for this job
    if (!fs.existsSync(manifestPath)) {
      throw new Error(
        `No manifest found for job ${job.id}. ` +
        `The default executor expects a manifest at ${manifestPath}. ` +
        `Provide a custom executor via ServerConfig.executor for production use.`,
      );
    }

    const manifestContent = fs.readFileSync(manifestPath, 'utf-8');
    const manifest = JSON.parse(manifestContent);

    const renderOptions: RenderOptions = {
      manifest,
      outputPath,
      assetsDir: outputDir,
      hooks: {
        onFrameRendered: (event) => {
          onProgress({
            frame: event.frame,
            totalFrames: event.totalFrames,
            percent: event.percent,
          });
        },
      },
      overrides: {
        ...(job.width ? { width: job.width } : {}),
        ...(job.height ? { height: job.height } : {}),
        ...(job.fps ? { fps: job.fps } : {}),
      },
    };

    await render(renderOptions);
  };
}

/**
 * Create a depthkit HTTP server instance.
 *
 * @param config - Server configuration.
 * @returns A server instance with listen() and close() methods.
 */
export function createServer(config: ServerConfig = {}): DepthkitServer {
  const {
    port = 3000,
    host = '0.0.0.0',
    outputDir = path.join(process.cwd(), 'output'),
    maxConcurrent = 1,
    executor,
  } = config;

  // Ensure output directory exists
  fs.mkdirSync(outputDir, { recursive: true });

  // Create job queue with executor
  const resolvedExecutor = executor ?? createDefaultExecutor(outputDir);

  const queue = new JobQueue({
    maxConcurrent,
    outputDir,
    executor: resolvedExecutor,
  });

  // Create Express app
  const app = express();

  // CORS middleware
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (_req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // JSON body parsing with error handling
  app.use(express.json({
    limit: '1mb',
    strict: true,
  }));

  // Handle JSON parse errors
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const e = err as Record<string, unknown>;
    if (e.type === 'entity.parse.failed' || (err instanceof Error && err.message?.includes('JSON'))) {
      res.status(400).json({ error: 'Invalid JSON in request body' });
      return;
    }
    if (e.type === 'entity.too.large') {
      res.status(400).json({ error: 'Request body too large' });
      return;
    }
    next(err);
  });

  // Mount routes
  const routes = createRoutes(queue, outputDir);
  app.use(routes);

  // Handle 404 for unknown routes
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: `Not found: ${_req.method} ${_req.path}` });
  });

  // Create HTTP server
  let requestedPort = port;
  let resolvedHost = host;
  const httpServer = http.createServer(app);

  const server: DepthkitServer = {
    app,
    httpServer,
    queue,
    port: requestedPort,

    async listen(): Promise<{ port: number; host: string }> {
      return new Promise((resolve, reject) => {
        httpServer.once('error', reject);
        httpServer.listen(requestedPort, resolvedHost, () => {
          const addr = httpServer.address();
          if (addr && typeof addr === 'object') {
            server.port = addr.port;
            resolve({ port: addr.port, host: resolvedHost });
          } else {
            resolve({ port: requestedPort, host: resolvedHost });
          }
        });
      });
    },

    async close(): Promise<void> {
      // Stop accepting new connections immediately
      return new Promise<void>((resolve) => {
        httpServer.close(() => {
          // After server stops accepting, wait for in-progress renders
          queue.drain().then(resolve, resolve);
        });
        // Safety timeout in case server is already closed
        setTimeout(() => {
          queue.drain().then(resolve, resolve);
        }, 200);
      });
    },
  };

  return server;
}
