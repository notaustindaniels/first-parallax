/**
 * Async job queue for managing concurrent render requests.
 *
 * OBJ-055: Job lifecycle management with FIFO ordering and concurrency limits.
 *
 * @module
 */
import { EventEmitter } from 'node:events';
import type { Job, JobStatus, JobProgress, JobExecutor } from './types.js';
/**
 * Options for constructing a JobQueue.
 */
export interface JobQueueOptions {
    /** Maximum concurrent jobs in 'rendering' state. Default: 1. */
    maxConcurrent?: number;
    /** Directory to store output files. Default: OS temp dir. */
    outputDir?: string;
    /** Executor function called to process each job. */
    executor?: JobExecutor;
}
/**
 * Parameters for enqueueing a new job.
 */
export interface EnqueueParams {
    topic: string;
    duration: number;
    style?: string;
    width?: number;
    height?: number;
    fps?: number;
}
/**
 * Async job queue with FIFO ordering and concurrency limits.
 *
 * Emits events:
 * - 'job:queued' (job: Job)
 * - 'job:rendering' (job: Job)
 * - 'job:complete' (job: Job)
 * - 'job:failed' (job: Job)
 */
export declare class JobQueue extends EventEmitter {
    private jobs;
    private queue;
    private activeCount;
    private readonly maxConcurrent;
    private readonly outputDir;
    private executor;
    private _drainResolvers;
    private _stopped;
    constructor(options?: JobQueueOptions);
    /**
     * Enqueue a new job. Returns the job ID.
     * The job starts in 'queued' status and will be picked up
     * when a rendering slot becomes available.
     */
    enqueue(params: EnqueueParams): string;
    /**
     * Get a job by ID. Returns undefined if not found.
     */
    getJob(id: string): Job | undefined;
    /**
     * Get a job's status by ID. Returns undefined if not found.
     */
    getStatus(id: string): JobStatus | undefined;
    /**
     * Update a job's status manually.
     * Returns true if the job was found and updated, false otherwise.
     */
    updateStatus(id: string, status: JobStatus, data?: {
        outputPath?: string;
        error?: string;
    }): boolean;
    /**
     * Update a job's render progress.
     * Returns true if updated, false if job not found.
     */
    updateProgress(id: string, progress: JobProgress): boolean;
    /**
     * List all jobs.
     */
    listJobs(): Job[];
    /**
     * Remove a job and optionally delete its output file.
     * Returns true if the job was found and removed, false otherwise.
     */
    removeJob(id: string): boolean;
    /**
     * Get the output path for a job.
     */
    getOutputPath(id: string): string;
    /**
     * Stop accepting new jobs and wait for in-progress renders to finish.
     * Returns a promise that resolves when all active jobs complete.
     */
    drain(): Promise<void>;
    /**
     * Number of currently rendering jobs.
     */
    get renderingCount(): number;
    /**
     * Total number of jobs in all states.
     */
    get totalJobs(): number;
    /**
     * Number of jobs waiting in the queue.
     */
    get queuedCount(): number;
    private generateId;
    private processNext;
    private executeJob;
}
//# sourceMappingURL=job-queue.d.ts.map