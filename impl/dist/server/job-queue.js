/**
 * Async job queue for managing concurrent render requests.
 *
 * OBJ-055: Job lifecycle management with FIFO ordering and concurrency limits.
 *
 * @module
 */
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { EventEmitter } from 'node:events';
/**
 * Async job queue with FIFO ordering and concurrency limits.
 *
 * Emits events:
 * - 'job:queued' (job: Job)
 * - 'job:rendering' (job: Job)
 * - 'job:complete' (job: Job)
 * - 'job:failed' (job: Job)
 */
export class JobQueue extends EventEmitter {
    jobs = new Map();
    queue = []; // Job IDs in FIFO order
    activeCount = 0;
    maxConcurrent;
    outputDir;
    executor;
    _drainResolvers = [];
    _stopped = false;
    constructor(options = {}) {
        super();
        this.maxConcurrent = options.maxConcurrent ?? 1;
        this.outputDir = options.outputDir ?? path.join(process.cwd(), 'output');
        this.executor = options.executor;
    }
    /**
     * Enqueue a new job. Returns the job ID.
     * The job starts in 'queued' status and will be picked up
     * when a rendering slot becomes available.
     */
    enqueue(params) {
        const id = this.generateId();
        const now = new Date();
        const job = {
            id,
            status: 'queued',
            topic: params.topic,
            duration: params.duration,
            createdAt: now,
            updatedAt: now,
            style: params.style,
            width: params.width,
            height: params.height,
            fps: params.fps,
        };
        this.jobs.set(id, job);
        this.queue.push(id);
        this.emit('job:queued', { ...job });
        // Try to process next in queue
        this.processNext();
        return id;
    }
    /**
     * Get a job by ID. Returns undefined if not found.
     */
    getJob(id) {
        const job = this.jobs.get(id);
        return job ? { ...job } : undefined;
    }
    /**
     * Get a job's status by ID. Returns undefined if not found.
     */
    getStatus(id) {
        const job = this.jobs.get(id);
        return job?.status;
    }
    /**
     * Update a job's status manually.
     * Returns true if the job was found and updated, false otherwise.
     */
    updateStatus(id, status, data) {
        const job = this.jobs.get(id);
        if (!job)
            return false;
        job.status = status;
        job.updatedAt = new Date();
        if (data?.outputPath !== undefined)
            job.outputPath = data.outputPath;
        if (data?.error !== undefined)
            job.error = data.error;
        this.emit(`job:${status}`, { ...job });
        return true;
    }
    /**
     * Update a job's render progress.
     * Returns true if updated, false if job not found.
     */
    updateProgress(id, progress) {
        const job = this.jobs.get(id);
        if (!job)
            return false;
        job.progress = { ...progress };
        job.updatedAt = new Date();
        return true;
    }
    /**
     * List all jobs.
     */
    listJobs() {
        return Array.from(this.jobs.values()).map((job) => ({ ...job }));
    }
    /**
     * Remove a job and optionally delete its output file.
     * Returns true if the job was found and removed, false otherwise.
     */
    removeJob(id) {
        const job = this.jobs.get(id);
        if (!job)
            return false;
        // Try to delete the output file if it exists
        if (job.outputPath) {
            try {
                fs.unlinkSync(job.outputPath);
            }
            catch {
                // File may not exist, that's OK
            }
        }
        this.jobs.delete(id);
        // Remove from pending queue if present
        const idx = this.queue.indexOf(id);
        if (idx !== -1)
            this.queue.splice(idx, 1);
        return true;
    }
    /**
     * Get the output path for a job.
     */
    getOutputPath(id) {
        return path.join(this.outputDir, `${id}.mp4`);
    }
    /**
     * Stop accepting new jobs and wait for in-progress renders to finish.
     * Returns a promise that resolves when all active jobs complete.
     */
    async drain() {
        this._stopped = true;
        if (this.activeCount === 0)
            return;
        return new Promise((resolve) => {
            this._drainResolvers.push(resolve);
        });
    }
    /**
     * Number of currently rendering jobs.
     */
    get renderingCount() {
        return this.activeCount;
    }
    /**
     * Total number of jobs in all states.
     */
    get totalJobs() {
        return this.jobs.size;
    }
    /**
     * Number of jobs waiting in the queue.
     */
    get queuedCount() {
        return this.queue.length;
    }
    // ────────────────────────────────────────────
    // Internal
    // ────────────────────────────────────────────
    generateId() {
        // URL-safe ID: UUID without dashes works, but let's use a cleaner format
        return randomUUID().replace(/-/g, '');
    }
    processNext() {
        if (this._stopped)
            return;
        if (!this.executor)
            return; // No executor — manual mode only
        if (this.activeCount >= this.maxConcurrent)
            return;
        if (this.queue.length === 0)
            return;
        const jobId = this.queue.shift();
        const job = this.jobs.get(jobId);
        if (!job)
            return; // Job was removed while queued
        this.activeCount++;
        job.status = 'rendering';
        job.updatedAt = new Date();
        this.emit('job:rendering', { ...job });
        const outputPath = this.getOutputPath(jobId);
        this.executeJob(job, outputPath);
    }
    async executeJob(job, outputPath) {
        try {
            await this.executor({ ...job }, outputPath, (progress) => {
                this.updateProgress(job.id, progress);
            });
            // Mark complete
            const j = this.jobs.get(job.id);
            if (j) {
                j.status = 'complete';
                j.outputPath = outputPath;
                j.updatedAt = new Date();
                this.emit('job:complete', { ...j });
            }
        }
        catch (err) {
            // Mark failed
            const j = this.jobs.get(job.id);
            if (j) {
                j.status = 'failed';
                j.error = err instanceof Error ? err.message : String(err);
                j.updatedAt = new Date();
                this.emit('job:failed', { ...j });
            }
        }
        finally {
            this.activeCount--;
            // Check if we need to resolve drain promises
            if (this.activeCount === 0 && this._drainResolvers.length > 0) {
                for (const resolve of this._drainResolvers) {
                    resolve();
                }
                this._drainResolvers = [];
            }
            // Process next in queue
            this.processNext();
        }
    }
}
//# sourceMappingURL=job-queue.js.map