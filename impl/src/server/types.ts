/**
 * Shared types for the depthkit HTTP server module.
 *
 * OBJ-055: n8n HTTP endpoint and job lifecycle types.
 *
 * @module
 */

import { z } from 'zod';

// ────────────────────────────────────────────
// Job Status
// ────────────────────────────────────────────

/**
 * Possible states for a render job.
 */
export type JobStatus = 'queued' | 'rendering' | 'complete' | 'failed';

// ────────────────────────────────────────────
// Job Progress
// ────────────────────────────────────────────

/**
 * Progress information for a rendering job.
 */
export interface JobProgress {
  frame: number;
  totalFrames: number;
  percent: number;
}

// ────────────────────────────────────────────
// Job
// ────────────────────────────────────────────

/**
 * Internal job representation stored in the job queue.
 */
export interface Job {
  id: string;
  status: JobStatus;
  topic: string;
  duration: number;
  createdAt: Date;
  updatedAt: Date;
  /** Optional style parameter from request. */
  style?: string;
  /** Optional resolution/fps overrides from request. */
  width?: number;
  height?: number;
  fps?: number;
  /** Path to the output MP4 file (set on completion). */
  outputPath?: string;
  /** Error message (set on failure). */
  error?: string;
  /** Render progress (updated during rendering). */
  progress?: JobProgress;
}

// ────────────────────────────────────────────
// Request / Response Types
// ────────────────────────────────────────────

/**
 * Zod schema for POST /jobs request body validation.
 */
export const CreateJobRequestSchema = z.object({
  topic: z.string().min(1, 'topic is required and must be a non-empty string'),
  duration: z.number().positive('duration must be a positive number'),
  style: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  fps: z.number().int().positive().optional(),
}).strict().passthrough();

// Use a looser schema that strips unknown fields
export const CreateJobRequestSchemaStrip = z.object({
  topic: z.string().min(1, 'topic is required and must be a non-empty string'),
  duration: z.number().positive('duration must be a positive number'),
  style: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  fps: z.number().int().positive().optional(),
});

/**
 * Type for the validated POST /jobs request body.
 */
export interface CreateJobRequest {
  topic: string;
  duration: number;
  style?: string;
  width?: number;
  height?: number;
  fps?: number;
}

/**
 * Response shape for GET /jobs/:id status endpoint.
 */
export interface JobStatusResponse {
  id: string;
  /** Status value. Uses past tense 'completed' for n8n compatibility (SC-05). */
  status: string;
  topic: string;
  duration: number;
  createdAt: string;
  updatedAt: string;
  progress?: {
    percent: number;
    frame: number;
    totalFrames: number;
  };
  error?: string;
  downloadUrl?: string;
  /** Snake-case alias for n8n compatibility (SC-05). */
  download_url?: string;
}

/**
 * Response shape for POST /jobs.
 */
export interface CreateJobResponse {
  jobId: string;
  /** Snake-case alias for n8n compatibility (SC-05). */
  job_id: string;
  status: JobStatus;
}

// ────────────────────────────────────────────
// Server Configuration
// ────────────────────────────────────────────

/**
 * Configuration options for the HTTP server.
 */
export interface ServerConfig {
  /** Port to listen on. Use 0 for a random available port. */
  port?: number;
  /** Host/IP to bind to. Default: '0.0.0.0'. */
  host?: string;
  /** Directory for storing rendered MP4 output files. */
  outputDir?: string;
  /** Maximum concurrent render jobs. Default: 1. */
  maxConcurrent?: number;
  /** Maximum queue size. 0 or undefined = unbounded. */
  maxQueueSize?: number;
  /**
   * Custom job executor function.
   * If provided, called instead of the default render() call.
   * The executor receives the job and output path, and should return a RenderResult-like object.
   */
  executor?: JobExecutor;
}

/**
 * Job executor function type.
 * Called by the queue to process a job. Should return when rendering is complete.
 */
export type JobExecutor = (
  job: Job,
  outputPath: string,
  onProgress: (progress: JobProgress) => void,
) => Promise<void>;
