/**
 * Shared types for the depthkit HTTP server module.
 *
 * OBJ-055: n8n HTTP endpoint and job lifecycle types.
 *
 * @module
 */
import { z } from 'zod';
/**
 * Possible states for a render job.
 */
export type JobStatus = 'queued' | 'rendering' | 'complete' | 'failed';
/**
 * Progress information for a rendering job.
 */
export interface JobProgress {
    frame: number;
    totalFrames: number;
    percent: number;
}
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
/**
 * Zod schema for POST /jobs request body validation.
 */
export declare const CreateJobRequestSchema: z.ZodObject<{
    topic: z.ZodString;
    duration: z.ZodNumber;
    style: z.ZodOptional<z.ZodString>;
    width: z.ZodOptional<z.ZodNumber>;
    height: z.ZodOptional<z.ZodNumber>;
    fps: z.ZodOptional<z.ZodNumber>;
}, "passthrough", z.ZodTypeAny, z.objectOutputType<{
    topic: z.ZodString;
    duration: z.ZodNumber;
    style: z.ZodOptional<z.ZodString>;
    width: z.ZodOptional<z.ZodNumber>;
    height: z.ZodOptional<z.ZodNumber>;
    fps: z.ZodOptional<z.ZodNumber>;
}, z.ZodTypeAny, "passthrough">, z.objectInputType<{
    topic: z.ZodString;
    duration: z.ZodNumber;
    style: z.ZodOptional<z.ZodString>;
    width: z.ZodOptional<z.ZodNumber>;
    height: z.ZodOptional<z.ZodNumber>;
    fps: z.ZodOptional<z.ZodNumber>;
}, z.ZodTypeAny, "passthrough">>;
export declare const CreateJobRequestSchemaStrip: z.ZodObject<{
    topic: z.ZodString;
    duration: z.ZodNumber;
    style: z.ZodOptional<z.ZodString>;
    width: z.ZodOptional<z.ZodNumber>;
    height: z.ZodOptional<z.ZodNumber>;
    fps: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    duration: number;
    topic: string;
    width?: number | undefined;
    height?: number | undefined;
    fps?: number | undefined;
    style?: string | undefined;
}, {
    duration: number;
    topic: string;
    width?: number | undefined;
    height?: number | undefined;
    fps?: number | undefined;
    style?: string | undefined;
}>;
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
export type JobExecutor = (job: Job, outputPath: string, onProgress: (progress: JobProgress) => void) => Promise<void>;
//# sourceMappingURL=types.d.ts.map