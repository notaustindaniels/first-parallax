/**
 * Express route definitions for the depthkit HTTP server.
 *
 * OBJ-055: POST /jobs, GET /jobs/:id, GET /jobs/:id/download, GET /health, GET /jobs
 *
 * @module
 */
import { Router } from 'express';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CreateJobRequestSchemaStrip } from './types.js';
/**
 * Map internal status to external API status.
 * 'complete' → 'completed' for n8n compatibility (SC-05).
 */
function mapStatus(status) {
    return status === 'complete' ? 'completed' : status;
}
/**
 * Create the Express router with all depthkit API routes.
 */
export function createRoutes(queue, outputDir) {
    const router = Router();
    // ── Health check ─────────────────────────────────────
    router.get('/health', (_req, res) => {
        res.json({ status: 'ok' });
    });
    // ── POST /jobs — Create a new render job ─────────────
    router.post('/jobs', (req, res) => {
        // Validate request body with Zod
        const result = CreateJobRequestSchemaStrip.safeParse(req.body);
        if (!result.success) {
            const errors = result.error.issues.map((issue) => {
                const field = issue.path.join('.');
                return `${field || 'body'}: ${issue.message}`;
            });
            res.status(400).json({
                error: 'Validation failed',
                details: errors,
            });
            return;
        }
        const { topic, duration, style, width, height, fps } = result.data;
        const jobId = queue.enqueue({
            topic,
            duration,
            style,
            width,
            height,
            fps,
        });
        const response = {
            jobId,
            job_id: jobId,
            status: 'queued',
        };
        res.status(202).json(response);
    });
    // ── GET /jobs — List all jobs ────────────────────────
    router.get('/jobs', (_req, res) => {
        const jobs = queue.listJobs();
        const response = jobs.map((job) => ({
            id: job.id,
            status: mapStatus(job.status),
            topic: job.topic,
            duration: job.duration,
            createdAt: job.createdAt instanceof Date ? job.createdAt.toISOString() : String(job.createdAt),
            updatedAt: job.updatedAt instanceof Date ? job.updatedAt.toISOString() : String(job.updatedAt),
            ...(job.progress ? {
                progress: {
                    percent: job.progress.percent,
                    frame: job.progress.frame,
                    totalFrames: job.progress.totalFrames,
                },
            } : {}),
            ...(job.error ? { error: job.error } : {}),
            ...(job.status === 'complete' ? {
                downloadUrl: `/jobs/${job.id}/download`,
                download_url: `/jobs/${job.id}/download`,
            } : {}),
        }));
        res.json(response);
    });
    // ── GET /jobs/:id — Get job status ───────────────────
    router.get('/jobs/:id', (req, res) => {
        const job = queue.getJob(req.params.id);
        if (!job) {
            res.status(404).json({ error: `Job not found: ${req.params.id}` });
            return;
        }
        const response = {
            id: job.id,
            status: mapStatus(job.status),
            topic: job.topic,
            duration: job.duration,
            createdAt: job.createdAt instanceof Date ? job.createdAt.toISOString() : String(job.createdAt),
            updatedAt: job.updatedAt instanceof Date ? job.updatedAt.toISOString() : String(job.updatedAt),
        };
        if (job.progress) {
            response.progress = {
                percent: job.progress.percent,
                frame: job.progress.frame,
                totalFrames: job.progress.totalFrames,
            };
        }
        if (job.error) {
            response.error = job.error;
        }
        if (job.status === 'complete') {
            response.downloadUrl = `/jobs/${job.id}/download`;
            response.download_url = `/jobs/${job.id}/download`;
        }
        res.json(response);
    });
    // ── GET /jobs/:id/download — Download rendered MP4 ───
    router.get('/jobs/:id/download', (req, res) => {
        const job = queue.getJob(req.params.id);
        if (!job) {
            res.status(404).json({ error: `Job not found: ${req.params.id}` });
            return;
        }
        if (job.status !== 'complete') {
            const statusCode = 409;
            res.status(statusCode).json({
                error: `Job is not yet complete`,
                status: job.status,
                ...(job.error ? { jobError: job.error } : {}),
            });
            return;
        }
        const filePath = job.outputPath || queue.getOutputPath(job.id);
        if (!fs.existsSync(filePath)) {
            res.status(500).json({
                error: 'Output file is missing on disk',
                outputPath: filePath,
            });
            return;
        }
        const fileName = path.basename(filePath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        const stream = fs.createReadStream(filePath);
        stream.pipe(res);
    });
    return router;
}
//# sourceMappingURL=routes.js.map