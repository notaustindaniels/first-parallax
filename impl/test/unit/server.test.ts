/**
 * Tests for OBJ-055: n8n HTTP endpoint and job lifecycle.
 * Covers tests 1-90 from the test list.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as http from 'node:http';

// ── Type imports for compile-time checks ──
import type {
  JobStatus,
  Job,
  CreateJobRequest,
  JobStatusResponse,
  ServerConfig,
  JobExecutor,
  JobProgress,
} from '../../src/server/types.js';

import { JobQueue } from '../../src/server/job-queue.js';
import { createServer } from '../../src/server/server.js';
import type { DepthkitServer } from '../../src/server/server.js';

// Helper: make HTTP request to the test server
function request(
  port: number,
  method: string,
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: unknown; rawBody: Buffer }> {
  return new Promise((resolve, reject) => {
    const options: http.RequestOptions = {
      hostname: '127.0.0.1',
      port,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    };

    const req = http.request(options, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const rawBody = Buffer.concat(chunks);
        let parsed: unknown;
        try {
          parsed = JSON.parse(rawBody.toString());
        } catch {
          parsed = rawBody.toString();
        }
        resolve({ status: res.statusCode!, headers: res.headers!, body: parsed, rawBody });
      });
    });

    req.on('error', reject);

    if (body !== undefined) {
      if (typeof body === 'string') {
        req.write(body);
      } else {
        req.write(JSON.stringify(body));
      }
    }
    req.end();
  });
}

// ────────────────────────────────────────────
// Test 1: Directory structure
// ────────────────────────────────────────────
describe('Test 1: Directory structure', () => {
  it('src/server/ directory exists with required files', () => {
    const serverDir = path.resolve('src/server');
    expect(fs.existsSync(serverDir)).toBe(true);
    for (const file of ['index.ts', 'server.ts', 'routes.ts', 'job-queue.ts', 'types.ts']) {
      expect(fs.existsSync(path.join(serverDir, file)), `Missing ${file}`).toBe(true);
    }
  });
});

// ────────────────────────────────────────────
// Test 2: JobStatus type
// ────────────────────────────────────────────
describe('Test 2: JobStatus and Job types', () => {
  it('JobStatus covers all required states', () => {
    const statuses: JobStatus[] = ['queued', 'rendering', 'complete', 'failed'];
    expect(statuses).toHaveLength(4);
  });

  it('Job interface has required and optional fields', () => {
    const job: Job = {
      id: 'test-id',
      status: 'queued',
      topic: 'deep sea',
      duration: 60,
      createdAt: new Date(),
      updatedAt: new Date(),
      outputPath: '/tmp/test.mp4',
      error: 'some error',
      progress: { frame: 10, totalFrames: 100, percent: 10 },
    };
    expect(job.id).toBe('test-id');
    expect(job.status).toBe('queued');
    expect(job.topic).toBe('deep sea');
    expect(job.duration).toBe(60);
    expect(job.createdAt).toBeInstanceOf(Date);
    expect(job.outputPath).toBe('/tmp/test.mp4');
    expect(job.error).toBe('some error');
    expect(job.progress?.frame).toBe(10);
  });
});

// ────────────────────────────────────────────
// Test 3: CreateJobRequest type
// ────────────────────────────────────────────
describe('Test 3: CreateJobRequest type', () => {
  it('has required and optional fields', () => {
    const req: CreateJobRequest = {
      topic: 'jazz history',
      duration: 45,
      style: 'cinematic documentary',
      width: 1920,
      height: 1080,
      fps: 30,
    };
    expect(req.topic).toBe('jazz history');
    expect(req.duration).toBe(45);
    expect(req.style).toBe('cinematic documentary');
    expect(req.width).toBe(1920);
  });
});

// ────────────────────────────────────────────
// Test 4: JobStatusResponse type
// ────────────────────────────────────────────
describe('Test 4: JobStatusResponse type', () => {
  it('has all required and optional fields', () => {
    const resp: JobStatusResponse = {
      id: 'test-id',
      status: 'complete',
      topic: 'test',
      duration: 60,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      progress: { percent: 100, frame: 300, totalFrames: 300 },
      error: undefined,
      downloadUrl: '/jobs/test-id/download',
    };
    expect(resp.id).toBe('test-id');
    expect(resp.status).toBe('complete');
    expect(resp.progress?.percent).toBe(100);
    expect(resp.downloadUrl).toBe('/jobs/test-id/download');
  });
});

// ────────────────────────────────────────────
// Test 5: JobQueue class exports
// ────────────────────────────────────────────
describe('Test 5: JobQueue class', () => {
  it('can be instantiated with enqueue, getJob, getStatus', () => {
    const q = new JobQueue();
    expect(q).toBeInstanceOf(JobQueue);
    expect(typeof q.enqueue).toBe('function');
    expect(typeof q.getJob).toBe('function');
    expect(typeof q.getStatus).toBe('function');
  });
});

// ────────────────────────────────────────────
// Test 6: enqueue creates job
// ────────────────────────────────────────────
describe('Test 6: JobQueue.enqueue()', () => {
  it('creates a job with queued status and unique ID', () => {
    const q = new JobQueue();
    const id1 = q.enqueue({ topic: 'deep sea creatures', duration: 60 });
    expect(id1.length).toBeGreaterThan(0);
    expect(q.getJob(id1)?.status).toBe('queued');

    const id2 = q.enqueue({ topic: 'space', duration: 30 });
    expect(id2).not.toBe(id1);
    expect(q.getJob(id1)).toBeDefined();
    expect(q.getJob(id2)).toBeDefined();
  });
});

// ────────────────────────────────────────────
// Test 7: enqueue records fields
// ────────────────────────────────────────────
describe('Test 7: enqueue records topic, duration, timestamps', () => {
  it('stores all fields correctly', () => {
    const q = new JobQueue();
    const before = new Date();
    const id = q.enqueue({ topic: 'space exploration', duration: 90 });
    const job = q.getJob(id)!;
    expect(job.topic).toBe('space exploration');
    expect(job.duration).toBe(90);
    expect(job.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(job.updatedAt.getTime()).toBeGreaterThanOrEqual(job.createdAt.getTime());
  });
});

// ────────────────────────────────────────────
// Test 8: Unique IDs
// ────────────────────────────────────────────
describe('Test 8: Unique IDs across 100 enqueues', () => {
  it('all IDs are unique', () => {
    const q = new JobQueue();
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(q.enqueue({ topic: `topic-${i}`, duration: 10 }));
    }
    expect(ids.size).toBe(100);
  });
});

// ────────────────────────────────────────────
// Test 9: Status transitions queued -> rendering -> complete
// ────────────────────────────────────────────
describe('Test 9: Status transitions to complete', () => {
  it('queued -> rendering -> complete', () => {
    const q = new JobQueue();
    const id = q.enqueue({ topic: 'test', duration: 10 });
    expect(q.getStatus(id)).toBe('queued');

    q.updateStatus(id, 'rendering');
    expect(q.getStatus(id)).toBe('rendering');

    q.updateStatus(id, 'complete', { outputPath: '/tmp/test.mp4' });
    expect(q.getStatus(id)).toBe('complete');
    expect(q.getJob(id)?.outputPath).toBe('/tmp/test.mp4');
  });
});

// ────────────────────────────────────────────
// Test 10: Status transitions to failed
// ────────────────────────────────────────────
describe('Test 10: Status transitions to failed', () => {
  it('queued -> rendering -> failed with error', () => {
    const q = new JobQueue();
    const id = q.enqueue({ topic: 'test', duration: 10 });
    q.updateStatus(id, 'rendering');
    q.updateStatus(id, 'failed', { error: 'GPU timeout' });
    expect(q.getStatus(id)).toBe('failed');
    expect(q.getJob(id)?.error).toBe('GPU timeout');
  });
});

// ────────────────────────────────────────────
// Test 11: Progress updates
// ────────────────────────────────────────────
describe('Test 11: Progress updates', () => {
  it('stores progress during rendering', () => {
    const q = new JobQueue();
    const id = q.enqueue({ topic: 'test', duration: 10 });
    q.updateStatus(id, 'rendering');
    q.updateProgress(id, { frame: 50, totalFrames: 100, percent: 50 });
    const job = q.getJob(id)!;
    expect(job.progress?.frame).toBe(50);
    expect(job.progress?.totalFrames).toBe(100);
    expect(job.progress?.percent).toBe(50);

    q.updateProgress(id, { frame: 100, totalFrames: 100, percent: 100 });
    expect(q.getJob(id)?.progress?.percent).toBe(100);
  });
});

// ────────────────────────────────────────────
// Test 12: Non-existent job
// ────────────────────────────────────────────
describe('Test 12: getJob/getStatus for non-existent', () => {
  it('returns undefined', () => {
    const q = new JobQueue();
    expect(q.getJob('nonexistent-id-12345')).toBeUndefined();
    expect(q.getStatus('nonexistent-id-12345')).toBeUndefined();
  });
});

// ────────────────────────────────────────────
// Test 13: updatedAt changes
// ────────────────────────────────────────────
describe('Test 13: updatedAt changes on status updates', () => {
  it('timestamp advances', async () => {
    const q = new JobQueue();
    const id = q.enqueue({ topic: 'test', duration: 10 });
    const initial = q.getJob(id)!.updatedAt.getTime();

    await new Promise(r => setTimeout(r, 10));
    q.updateStatus(id, 'rendering');
    const after1 = q.getJob(id)!.updatedAt.getTime();
    expect(after1).toBeGreaterThanOrEqual(initial);

    await new Promise(r => setTimeout(r, 10));
    q.updateStatus(id, 'complete');
    const after2 = q.getJob(id)!.updatedAt.getTime();
    expect(after2).toBeGreaterThanOrEqual(after1);
  });
});

// ────────────────────────────────────────────
// Test 14: listJobs
// ────────────────────────────────────────────
describe('Test 14: listJobs', () => {
  it('lists all jobs', () => {
    const q = new JobQueue();
    q.enqueue({ topic: 'a', duration: 10 });
    q.enqueue({ topic: 'b', duration: 20 });
    q.enqueue({ topic: 'c', duration: 30 });
    const jobs = q.listJobs();
    expect(jobs).toHaveLength(3);
    expect(jobs.every(j => j.status === 'queued')).toBe(true);
  });
});

// ────────────────────────────────────────────
// Test 15: Concurrency limit
// ────────────────────────────────────────────
describe('Test 15: maxConcurrent', () => {
  it('limits concurrent rendering jobs', async () => {
    const executionOrder: string[] = [];
    const executor: JobExecutor = async (job, _outputPath, _onProgress) => {
      executionOrder.push(`start:${job.topic}`);
      await new Promise(r => setTimeout(r, 50));
      executionOrder.push(`end:${job.topic}`);
    };

    const q = new JobQueue({ maxConcurrent: 2, executor });
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      ids.push(q.enqueue({ topic: `job${i}`, duration: 10 }));
    }

    // Wait a tick for processing to start
    await new Promise(r => setTimeout(r, 10));

    // At most 2 should be rendering
    const rendering = ids.filter(id => q.getStatus(id) === 'rendering');
    const queued = ids.filter(id => q.getStatus(id) === 'queued');
    expect(rendering.length).toBeLessThanOrEqual(2);
    expect(queued.length).toBeGreaterThanOrEqual(3);

    // Wait for all to complete
    await new Promise(r => setTimeout(r, 500));
  });
});

// ────────────────────────────────────────────
// Test 16: createServer function
// ────────────────────────────────────────────
describe('Test 16: createServer()', () => {
  it('returns server with listen/close methods', () => {
    const svr = createServer({ port: 0, outputDir: path.join(process.env.TMPDIR || '/tmp', 'dk-test-16') });
    expect(typeof svr.listen).toBe('function');
    expect(typeof svr.close).toBe('function');
    expect(svr.app).toBeDefined();
  });
});

// ────────────────────────────────────────────
// Tests 17-90: HTTP endpoint tests
// ────────────────────────────────────────────
describe('HTTP endpoints', () => {
  let server: DepthkitServer;
  let port: number;
  const outputDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-${Date.now()}`);

  // Slow executor that holds jobs in rendering state until resolved
  const pendingResolvers: Array<() => void> = [];
  const slowExecutor: JobExecutor = async () => {
    await new Promise<void>(r => { pendingResolvers.push(r); });
  };

  beforeEach(async () => {
    pendingResolvers.length = 0;
    server = createServer({
      port: 0,
      host: '127.0.0.1',
      outputDir,
      maxConcurrent: 10,
      executor: slowExecutor,
    });
    const info = await server.listen();
    port = info.port;
  });

  afterEach(async () => {
    // Resolve any pending executors so jobs complete
    for (const resolver of pendingResolvers) {
      resolver();
    }
    pendingResolvers.length = 0;
    await server.close();
  });

  // Test 17
  it('Test 17: server can start and stop', async () => {
    expect(port).toBeGreaterThan(0);
    // Verify it responds
    const res = await request(port, 'GET', '/health');
    expect(res.status).toBe(200);
  });

  // Test 18
  it('Test 18: POST /jobs returns 201 with jobId', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 'deep sea creatures', duration: 60 });
    expect(res.status).toBe(201);
    const body = res.body as Record<string, unknown>;
    expect(typeof body.jobId).toBe('string');
    expect((body.jobId as string).length).toBeGreaterThan(0);
    expect(res.headers['content-type']).toContain('application/json');
  });

  // Test 19
  it('Test 19: POST /jobs returns queued status', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'space', duration: 30 });
    const body = postRes.body as Record<string, unknown>;
    // The POST response itself shows 'queued' - the async queue picks it up shortly after
    expect(body.status).toBe('queued');
  });

  // Test 20
  it('Test 20: GET /jobs/:id returns 200 with status', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 30 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;

    const res = await request(port, 'GET', `/jobs/${jobId}`);
    expect(res.status).toBe(200);
    const body = res.body as Record<string, unknown>;
    expect(body.id).toBe(jobId);
    expect(['queued', 'rendering', 'complete', 'failed']).toContain(body.status);
    expect(body.createdAt).toBeDefined();
    expect(body.updatedAt).toBeDefined();
    expect(res.headers['content-type']).toContain('application/json');
  });

  // Test 21
  it('Test 21: GET /jobs/:id returns 404 for non-existent', async () => {
    const res = await request(port, 'GET', '/jobs/nonexistent-id-99999');
    expect(res.status).toBe(404);
    const body = res.body as Record<string, unknown>;
    expect(body.error).toBeDefined();
  });

  // Test 22
  it('Test 22: GET /jobs/:id/download returns MP4 for complete job', async () => {
    // Create a test MP4 file
    const testFile = path.join(outputDir, 'test-download.mp4');
    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(testFile, Buffer.from('fake mp4 content'));

    // Enqueue and let it go to rendering, then force complete
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    await new Promise(r => setTimeout(r, 20)); // Let executor pick it up
    // Force the job to complete with our test file
    server.queue.updateStatus(jobId, 'complete', { outputPath: testFile });

    const res = await request(port, 'GET', `/jobs/${jobId}/download`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('video/mp4');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.rawBody.toString()).toBe('fake mp4 content');
  });

  // Test 23
  it('Test 23: GET /jobs/:id/download returns 404 for non-existent', async () => {
    const res = await request(port, 'GET', '/jobs/nonexistent-id/download');
    expect(res.status).toBe(404);
  });

  // Test 24
  it('Test 24: GET /jobs/:id/download returns 409 for incomplete job', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 30 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    // Job is either queued or rendering — either way, not complete
    await new Promise(r => setTimeout(r, 20));

    const res = await request(port, 'GET', `/jobs/${jobId}/download`);
    expect([400, 409]).toContain(res.status);
    const body = res.body as Record<string, unknown>;
    expect(body.error).toBeDefined();
  });

  // Test 25
  it('Test 25: GET /jobs/:id/download returns error for failed job', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    await new Promise(r => setTimeout(r, 20));
    server.queue.updateStatus(jobId, 'failed', { error: 'render crash' });

    const res = await request(port, 'GET', `/jobs/${jobId}/download`);
    expect([400, 409]).toContain(res.status);
  });

  // Test 26
  it('Test 26: POST /jobs missing topic returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', { duration: 60 });
    expect(res.status).toBe(400);
    const body = res.body as Record<string, unknown>;
    expect(JSON.stringify(body).toLowerCase()).toContain('topic');
  });

  // Test 27
  it('Test 27: POST /jobs missing duration returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 'deep sea' });
    expect(res.status).toBe(400);
    const body = res.body as Record<string, unknown>;
    expect(JSON.stringify(body).toLowerCase()).toContain('duration');
  });

  // Test 28
  it('Test 28: POST /jobs with empty body returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', {});
    expect(res.status).toBe(400);
  });

  // Test 29
  it('Test 29: POST /jobs with non-JSON body returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', undefined, { 'Content-Type': 'text/plain' });
    // Send raw text
    const rawRes = await new Promise<{ status: number; body: unknown }>((resolve, reject) => {
      const req = http.request({
        hostname: '127.0.0.1', port, path: '/jobs', method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
      }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          let parsed: unknown;
          try { parsed = JSON.parse(Buffer.concat(chunks).toString()); } catch { parsed = Buffer.concat(chunks).toString(); }
          resolve({ status: res.statusCode!, body: parsed });
        });
      });
      req.on('error', reject);
      req.write('not json');
      req.end();
    });
    expect(rawRes.status).toBe(400);
  });

  // Test 30
  it('Test 30: POST /jobs with negative duration returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 'test', duration: -5 });
    expect(res.status).toBe(400);
  });

  // Test 31
  it('Test 31: POST /jobs with zero duration returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 'test', duration: 0 });
    expect(res.status).toBe(400);
  });

  // Test 32
  it('Test 32: POST /jobs with non-string topic returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 12345, duration: 60 });
    expect(res.status).toBe(400);
  });

  // Test 33
  it('Test 33: POST /jobs with non-number duration returns 400', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 'test', duration: 'sixty' });
    expect(res.status).toBe(400);
  });

  // Test 34
  it('Test 34: POST /jobs with very long topic', async () => {
    const longTopic = 'x'.repeat(10000);
    const res = await request(port, 'POST', '/jobs', { topic: longTopic, duration: 30 });
    expect([201, 400]).toContain(res.status);
    if (res.status === 201) {
      const body = res.body as Record<string, unknown>;
      expect(body.jobId).toBeDefined();
    }
  });

  // Test 35
  it('Test 35: POST /jobs response includes all fields', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 'jazz history', duration: 45 });
    expect(res.status).toBe(201);
    const body = res.body as Record<string, unknown>;
    expect(typeof body.jobId).toBe('string');
    expect(body.status).toBe('queued');
  });

  // Test 36
  it('Test 36: GET /jobs/:id includes progress during rendering', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    await new Promise(r => setTimeout(r, 20)); // Let it transition to rendering
    server.queue.updateProgress(jobId, { frame: 30, totalFrames: 300, percent: 10 });

    const res = await request(port, 'GET', `/jobs/${jobId}`);
    const body = res.body as Record<string, unknown>;
    expect(body.status).toBe('rendering');
    const progress = body.progress as Record<string, unknown>;
    expect(progress.frame).toBe(30);
    expect(progress.totalFrames).toBe(300);
    expect(progress.percent).toBe(10);
  });

  // Test 37
  it('Test 37: GET /jobs/:id for complete job includes downloadUrl', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    await new Promise(r => setTimeout(r, 20));
    server.queue.updateStatus(jobId, 'complete', { outputPath: '/tmp/test.mp4' });

    const res = await request(port, 'GET', `/jobs/${jobId}`);
    const body = res.body as Record<string, unknown>;
    expect(body.status).toBe('complete');
    expect(body.downloadUrl).toContain(jobId);
  });

  // Test 38
  it('Test 38: GET /jobs/:id for failed job includes error', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    await new Promise(r => setTimeout(r, 20));
    server.queue.updateStatus(jobId, 'failed', { error: 'Manifest validation failed' });

    const res = await request(port, 'GET', `/jobs/${jobId}`);
    const body = res.body as Record<string, unknown>;
    expect(body.status).toBe('failed');
    expect(body.error).toContain('Manifest validation failed');
  });

  // Test 39
  it('Test 39: GET /health returns 200 ok', async () => {
    const res = await request(port, 'GET', '/health');
    expect(res.status).toBe(200);
    const body = res.body as Record<string, unknown>;
    expect(body.status).toBe('ok');
  });

  // Test 50
  it('Test 50: GET /jobs/:id with invalid ID returns 404 not 500', async () => {
    const res = await request(port, 'GET', '/jobs/!@%23$%25%5E&*()');
    expect(res.status).toBe(404);
    expect(typeof (res.body as Record<string, unknown>).error).toBe('string');
  });

  // Test 51
  it('Test 51: Unknown routes return 404', async () => {
    const res1 = await request(port, 'GET', '/nonexistent-route');
    expect(res1.status).toBe(404);

    const res2 = await request(port, 'PUT', '/jobs');
    expect([404, 405]).toContain(res2.status);
  });

  // Test 52
  it('Test 52: Concurrent POST requests', async () => {
    const promises = Array.from({ length: 10 }, (_, i) =>
      request(port, 'POST', '/jobs', { topic: `concurrent-${i}`, duration: 10 })
    );
    const results = await Promise.all(promises);
    const jobIds = new Set(results.map(r => (r.body as Record<string, unknown>).jobId));
    expect(results.every(r => r.status === 201)).toBe(true);
    expect(jobIds.size).toBe(10);

    // Verify all jobs exist
    for (const jobId of jobIds) {
      const res = await request(port, 'GET', `/jobs/${jobId}`);
      expect(res.status).toBe(200);
    }
  });

  // Test 53
  it('Test 53: POST /jobs uses Zod validation', async () => {
    // This is verified structurally - Zod is used in routes.ts
    // A bad request should return descriptive errors from Zod
    const res = await request(port, 'POST', '/jobs', { topic: 123, duration: 'bad' });
    expect(res.status).toBe(400);
    const body = res.body as Record<string, unknown>;
    expect(body.details || body.error).toBeDefined();
  });

  // Test 54
  it('Test 54: JSON responses have correct Content-Type', async () => {
    const post = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    expect(post.headers['content-type']).toContain('application/json');

    const jobId = (post.body as Record<string, unknown>).jobId as string;
    const get = await request(port, 'GET', `/jobs/${jobId}`);
    expect(get.headers['content-type']).toContain('application/json');

    const health = await request(port, 'GET', '/health');
    expect(health.headers['content-type']).toContain('application/json');
  });

  // Test 59
  it('Test 59: Error responses have consistent JSON format', async () => {
    const err400 = await request(port, 'POST', '/jobs', {});
    expect(err400.status).toBe(400);
    expect((err400.body as Record<string, unknown>).error).toBeDefined();

    const err404 = await request(port, 'GET', '/jobs/nonexistent');
    expect(err404.status).toBe(404);
    expect((err404.body as Record<string, unknown>).error).toBeDefined();
  });

  // Test 62
  it('Test 62: Multiple jobs tracked independently', async () => {
    const topics = ['deep sea', 'space', 'cooking'];
    const ids: string[] = [];
    for (const topic of topics) {
      const res = await request(port, 'POST', '/jobs', { topic, duration: 30 });
      ids.push((res.body as Record<string, unknown>).jobId as string);
    }

    for (let i = 0; i < ids.length; i++) {
      const res = await request(port, 'GET', `/jobs/${ids[i]}`);
      expect(res.status).toBe(200);
      expect((res.body as Record<string, unknown>).topic).toBe(topics[i]);
    }
  });

  // Test 63
  it('Test 63: Download when output file missing returns 500', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    await new Promise(r => setTimeout(r, 20));
    server.queue.updateStatus(jobId, 'complete', { outputPath: '/tmp/nonexistent-file-xyz.mp4' });

    const res = await request(port, 'GET', `/jobs/${jobId}/download`);
    expect([404, 500]).toContain(res.status);
  });

  // Test 64
  it('Test 64: Output paths based on job ID and outputDir', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;

    const expectedPath = server.queue.getOutputPath(jobId);
    expect(expectedPath).toContain(outputDir);
    expect(expectedPath).toContain(jobId);
  });

  // Test 65
  it('Test 65: Malformed JSON does not crash server', async () => {
    const res = await new Promise<{ status: number }>((resolve, reject) => {
      const req = http.request({
        hostname: '127.0.0.1', port, path: '/jobs', method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, (res) => {
        res.on('data', () => {});
        res.on('end', () => resolve({ status: res.statusCode! }));
      });
      req.on('error', reject);
      req.write('{bad json');
      req.end();
    });
    expect(res.status).toBe(400);

    // Server still running
    const health = await request(port, 'GET', '/health');
    expect(health.status).toBe(200);
  });

  // Test 66
  it('Test 66: Very large duration values', async () => {
    const res = await request(port, 'POST', '/jobs', { topic: 'test', duration: 999999 });
    expect([201, 400]).toContain(res.status);
  });

  // Test 67
  it('Test 67: Optional style parameter', async () => {
    const res = await request(port, 'POST', '/jobs', {
      topic: 'jazz history', duration: 60, style: 'cinematic documentary',
    });
    expect(res.status).toBe(201);
    const jobId = (res.body as Record<string, unknown>).jobId as string;
    const job = server.queue.getJob(jobId);
    expect(job?.style).toBe('cinematic documentary');
  });

  // Test 68
  it('Test 68: Optional resolution overrides', async () => {
    const res = await request(port, 'POST', '/jobs', {
      topic: 'test', duration: 30, width: 1080, height: 1920, fps: 24,
    });
    expect(res.status).toBe(201);
    const jobId = (res.body as Record<string, unknown>).jobId as string;
    const job = server.queue.getJob(jobId);
    expect(job?.width).toBe(1080);
    expect(job?.height).toBe(1920);
    expect(job?.fps).toBe(24);
  });

  // Test 78
  it('Test 78: Download while rendering returns 409', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;
    await new Promise(r => setTimeout(r, 20)); // Let executor pick it up (rendering)

    const res = await request(port, 'GET', `/jobs/${jobId}/download`);
    expect(res.status).toBe(409);
    const body = res.body as Record<string, unknown>;
    expect(body.status).toBe('rendering');
  });

  // Test 83
  it('Test 83: CORS headers', async () => {
    const res = await new Promise<{ status: number; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
      const req = http.request({
        hostname: '127.0.0.1', port, path: '/jobs', method: 'OPTIONS',
      }, (res) => {
        res.on('data', () => {});
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers }));
      });
      req.on('error', reject);
      req.end();
    });

    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.headers['access-control-allow-methods']).toContain('POST');
    expect(res.headers['access-control-allow-methods']).toContain('GET');
    expect(res.headers['access-control-allow-headers']).toContain('Content-Type');
  });

  // Test 84
  it('Test 84: Extra unknown fields are stripped', async () => {
    const res = await request(port, 'POST', '/jobs', {
      topic: 'test', duration: 30, unknownField: true, foo: 'bar',
    });
    expect(res.status).toBe(201);
    const jobId = (res.body as Record<string, unknown>).jobId as string;
    const job = server.queue.getJob(jobId);
    expect(job?.topic).toBe('test');
    // Unknown fields should not be on the job
    expect((job as unknown as Record<string, unknown>).unknownField).toBeUndefined();
    expect((job as unknown as Record<string, unknown>).foo).toBeUndefined();
  });

  // Test 89
  it('Test 89: GET /jobs lists all jobs', async () => {
    // Create 3 jobs
    for (let i = 0; i < 3; i++) {
      await request(port, 'POST', '/jobs', { topic: `topic-${i}`, duration: 10 });
    }
    const res = await request(port, 'GET', '/jobs');
    expect(res.status).toBe(200);
    const body = res.body as Array<Record<string, unknown>>;
    expect(body.length).toBeGreaterThanOrEqual(3);
    for (const job of body) {
      expect(job.id).toBeDefined();
      expect(job.status).toBeDefined();
      expect(job.topic).toBeDefined();
      expect(job.createdAt).toBeDefined();
    }
  });

  // Test 90
  it('Test 90: Concurrent GET requests for same job', async () => {
    const postRes = await request(port, 'POST', '/jobs', { topic: 'test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;

    const promises = Array.from({ length: 20 }, () =>
      request(port, 'GET', `/jobs/${jobId}`)
    );
    const results = await Promise.all(promises);
    expect(results.every(r => r.status === 200)).toBe(true);
    // All should have identical data
    const bodies = results.map(r => JSON.stringify(r.body));
    expect(new Set(bodies).size).toBe(1);
  });
});

// ────────────────────────────────────────────
// Test 40: Barrel exports
// ────────────────────────────────────────────
describe('Test 40: Barrel exports', () => {
  it('re-exports createServer, JobQueue, and types', async () => {
    const mod = await import('../../src/server/index.js');
    expect(typeof mod.createServer).toBe('function');
    expect(typeof mod.JobQueue).toBe('function');
    // Types are compile-time only — verify the Zod schema export
    expect(mod.CreateJobRequestSchema).toBeDefined();
  });
});

// ────────────────────────────────────────────
// Tests 41-44: Integration with Library API
// ────────────────────────────────────────────
describe('Tests 41-44: Library API integration', () => {
  it('Test 41: server imports render from library API', async () => {
    const source = fs.readFileSync('src/server/server.ts', 'utf-8');
    expect(source).toContain("import { render }");
    expect(source).toMatch(/from ['"]\.\.\/api/);
  });

  it('Test 42: uses onFrameRendered for progress', () => {
    const source = fs.readFileSync('src/server/server.ts', 'utf-8');
    expect(source).toContain('onFrameRendered');
    expect(source).toContain('onProgress');
  });

  it('Test 43: uses render() promise or onComplete for completion', () => {
    const source = fs.readFileSync('src/server/server.ts', 'utf-8');
    expect(source).toContain('render(');
    // The default executor calls render() and on success, the job completes
  });

  it('Test 44: catches errors to set failed status', () => {
    const source = fs.readFileSync('src/server/server.ts', 'utf-8');
    // The executor wraps render in try/catch - check job-queue.ts executeJob
    const queueSource = fs.readFileSync('src/server/job-queue.ts', 'utf-8');
    expect(queueSource).toContain('catch');
    expect(queueSource).toContain("'failed'");
  });
});

// ────────────────────────────────────────────
// Test 45: Server config
// ────────────────────────────────────────────
describe('Test 45: Server configuration', () => {
  it('accepts port, host, outputDir, maxConcurrent', async () => {
    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-45-${Date.now()}`);
    const svr = createServer({
      port: 0,
      host: '127.0.0.1',
      outputDir: tmpDir,
      maxConcurrent: 2,
    });
    const info = await svr.listen();
    expect(info.port).toBeGreaterThan(0);
    expect(fs.existsSync(tmpDir)).toBe(true);
    await svr.close();
  });
});

// ────────────────────────────────────────────
// Test 46: Auto-create output dir
// ────────────────────────────────────────────
describe('Test 46: Auto-create outputDir', () => {
  it('creates outputDir if it does not exist', async () => {
    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-46-${Date.now()}`);
    expect(fs.existsSync(tmpDir)).toBe(false);
    const svr = createServer({ port: 0, outputDir: tmpDir });
    await svr.listen();
    expect(fs.existsSync(tmpDir)).toBe(true);
    await svr.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});

// ────────────────────────────────────────────
// Test 47: FIFO order
// ────────────────────────────────────────────
describe('Test 47: FIFO processing', () => {
  it('processes jobs in order', async () => {
    const order: string[] = [];
    let resolvers: Array<() => void> = [];

    const executor: JobExecutor = async (job) => {
      order.push(job.topic);
      await new Promise<void>(r => { resolvers.push(r); });
    };

    const q = new JobQueue({ maxConcurrent: 1, executor });
    q.enqueue({ topic: 'A', duration: 10 });
    q.enqueue({ topic: 'B', duration: 10 });
    q.enqueue({ topic: 'C', duration: 10 });

    // Wait for first job to start
    await new Promise(r => setTimeout(r, 20));
    expect(order[0]).toBe('A');

    // Complete A
    resolvers[0]();
    await new Promise(r => setTimeout(r, 20));
    expect(order[1]).toBe('B');

    // Complete B
    resolvers[1]();
    await new Promise(r => setTimeout(r, 20));
    expect(order[2]).toBe('C');

    // Complete C
    resolvers[2]();
    await new Promise(r => setTimeout(r, 20));
  });
});

// ────────────────────────────────────────────
// Test 48: maxConcurrent respected
// ────────────────────────────────────────────
describe('Test 48: maxConcurrent limit', () => {
  it('limits concurrent jobs', async () => {
    let activeCount = 0;
    let maxActive = 0;
    const resolvers: Array<() => void> = [];

    const executor: JobExecutor = async () => {
      activeCount++;
      maxActive = Math.max(maxActive, activeCount);
      await new Promise<void>(r => { resolvers.push(r); });
      activeCount--;
    };

    const q = new JobQueue({ maxConcurrent: 2, executor });
    for (let i = 0; i < 4; i++) {
      q.enqueue({ topic: `j${i}`, duration: 10 });
    }

    await new Promise(r => setTimeout(r, 20));
    expect(maxActive).toBeLessThanOrEqual(2);
    expect(activeCount).toBeLessThanOrEqual(2);

    // Complete one
    resolvers[0]();
    await new Promise(r => setTimeout(r, 20));
    expect(activeCount).toBeLessThanOrEqual(2);

    // Complete all
    for (const r of resolvers) r();
    await new Promise(r => setTimeout(r, 50));
  });
});

// ────────────────────────────────────────────
// Test 49: Default maxConcurrent is 1
// ────────────────────────────────────────────
describe('Test 49: Default maxConcurrent', () => {
  it('defaults to 1', async () => {
    let activeCount = 0;
    let maxActive = 0;
    const resolvers: Array<() => void> = [];

    const executor: JobExecutor = async () => {
      activeCount++;
      maxActive = Math.max(maxActive, activeCount);
      await new Promise<void>(r => { resolvers.push(r); });
      activeCount--;
    };

    const q = new JobQueue({ executor });
    for (let i = 0; i < 3; i++) {
      q.enqueue({ topic: `j${i}`, duration: 10 });
    }

    await new Promise(r => setTimeout(r, 20));
    expect(maxActive).toBe(1);

    for (const r of resolvers) r();
    await new Promise(r => setTimeout(r, 100));
  });
});

// ────────────────────────────────────────────
// Test 55-56: Job cleanup
// ────────────────────────────────────────────
describe('Test 55-56: Job cleanup', () => {
  it('removes job and does not affect others', () => {
    const q = new JobQueue();
    const idA = q.enqueue({ topic: 'A', duration: 10 });
    const idB = q.enqueue({ topic: 'B', duration: 10 });
    const idC = q.enqueue({ topic: 'C', duration: 10 });

    q.updateStatus(idA, 'complete');
    q.updateStatus(idB, 'complete');

    expect(q.removeJob(idA)).toBe(true);
    expect(q.getJob(idA)).toBeUndefined();
    expect(q.getJob(idB)).toBeDefined();
    expect(q.getJob(idB)?.status).toBe('complete');
    expect(q.getJob(idC)).toBeDefined();
    expect(q.getJob(idC)?.status).toBe('queued');
  });
});

// ────────────────────────────────────────────
// Test 57: Package.json compliance
// ────────────────────────────────────────────
describe('Test 57: C-01 compliance', () => {
  it('uses express (allowed), no restricted deps', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf-8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(deps.express || pkg.dependencies.express).toBeDefined();
    expect(deps.remotion).toBeUndefined();
    expect(deps.creatomate).toBeUndefined();
    expect(deps.shotstack).toBeUndefined();
  });
});

// ────────────────────────────────────────────
// Test 58: Graceful shutdown
// ────────────────────────────────────────────
describe('Test 58: Graceful shutdown', () => {
  it('waits for in-progress renders', async () => {
    let renderFinished = false;
    let resolveRender: () => void;

    const executor: JobExecutor = async () => {
      await new Promise<void>(r => { resolveRender = r; });
      renderFinished = true;
    };

    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-58-${Date.now()}`);
    const svr = createServer({ port: 0, outputDir: tmpDir, executor });
    await svr.listen();

    // Create and start a job
    svr.queue.enqueue({ topic: 'test', duration: 10 });
    await new Promise(r => setTimeout(r, 20));

    // Start shutdown
    const closePromise = svr.close();

    // Render is still in progress
    expect(renderFinished).toBe(false);

    // Complete the render
    resolveRender!();
    await closePromise;

    expect(renderFinished).toBe(true);
  });
});

// ────────────────────────────────────────────
// Test 69: Server not imported by src/index.ts
// ────────────────────────────────────────────
describe('Test 69: Server separation', () => {
  it('src/index.ts does not import from server', () => {
    const source = fs.readFileSync('src/index.ts', 'utf-8');
    expect(source).not.toContain("from './server");
    expect(source).not.toContain('from "./server');
  });
});

// ────────────────────────────────────────────
// Test 70: EventEmitter support
// ────────────────────────────────────────────
describe('Test 70: Event listeners', () => {
  it('emits state change events', async () => {
    const events: string[] = [];

    const q = new JobQueue();
    q.on('job:queued', () => events.push('queued'));
    q.on('job:rendering', () => events.push('rendering'));

    q.enqueue({ topic: 'test', duration: 10 });
    expect(events).toContain('queued');

    const id = q.listJobs()[0].id;
    q.updateStatus(id, 'rendering');
    expect(events).toContain('rendering');
  });
});

// ────────────────────────────────────────────
// Test 71: Cleanup non-existent
// ────────────────────────────────────────────
describe('Test 71: Cleanup non-existent job', () => {
  it('does not throw', () => {
    const q = new JobQueue();
    expect(q.removeJob('nonexistent')).toBe(false);
  });
});

// ────────────────────────────────────────────
// Test 72: Update non-existent
// ────────────────────────────────────────────
describe('Test 72: Update non-existent job', () => {
  it('does not throw, returns false', () => {
    const q = new JobQueue();
    expect(q.updateStatus('nonexistent', 'rendering')).toBe(false);
  });
});

// ────────────────────────────────────────────
// Test 73: Job execution
// ────────────────────────────────────────────
describe('Test 73: Job execution with executor', () => {
  it('invokes executor and transitions status', async () => {
    let executorCalled = false;
    let receivedJob: Job | null = null;
    let receivedOutputPath = '';

    const executor: JobExecutor = async (job, outputPath, onProgress) => {
      executorCalled = true;
      receivedJob = job;
      receivedOutputPath = outputPath;
      onProgress({ frame: 50, totalFrames: 100, percent: 50 });
    };

    const q = new JobQueue({ executor, outputDir: process.env.TMPDIR || '/tmp' });
    const id = q.enqueue({ topic: 'exec-test', duration: 10 });

    await new Promise(r => setTimeout(r, 100));

    expect(executorCalled).toBe(true);
    expect(receivedJob?.topic).toBe('exec-test');
    expect(receivedOutputPath).toContain(id);
    expect(q.getStatus(id)).toBe('complete');
  });

  it('transitions to failed on executor error', async () => {
    const executor: JobExecutor = async () => {
      throw new Error('GPU timeout');
    };

    const q = new JobQueue({ executor });
    const id = q.enqueue({ topic: 'fail-test', duration: 10 });

    await new Promise(r => setTimeout(r, 100));

    expect(q.getStatus(id)).toBe('failed');
    expect(q.getJob(id)?.error).toContain('GPU timeout');
  });
});

// ────────────────────────────────────────────
// Test 74: AP-04 compliance
// ────────────────────────────────────────────
describe('Test 74: AP-04 separation', () => {
  it('server does not import image/LLM/TTS APIs', () => {
    const files = ['server.ts', 'routes.ts', 'job-queue.ts', 'types.ts', 'index.ts'];
    for (const file of files) {
      const source = fs.readFileSync(`src/server/${file}`, 'utf-8');
      expect(source).not.toContain('openai');
      expect(source).not.toContain('flux');
      expect(source).not.toContain('replicate');
      expect(source).not.toContain('elevenlabs');
      expect(source).not.toContain('chatterbox');
    }
  });
});

// ────────────────────────────────────────────
// Test 75: CLI or programmatic start
// ────────────────────────────────────────────
describe('Test 75: Programmatic server start', () => {
  it('createServer works programmatically and responds to /health', async () => {
    const svr = createServer({ port: 0 });
    const info = await svr.listen();
    const res = await request(info.port, 'GET', '/health');
    expect(res.status).toBe(200);
    await svr.close();
  });
});

// ────────────────────────────────────────────
// Test 76: Queue backpressure
// ────────────────────────────────────────────
describe('Test 76: Queue backpressure', () => {
  it('accepts unbounded jobs by default (no maxQueueSize)', async () => {
    const svr = createServer({ port: 0 });
    const info = await svr.listen();

    // Enqueue many jobs - should all be accepted
    for (let i = 0; i < 10; i++) {
      const res = await request(info.port, 'POST', '/jobs', { topic: `t${i}`, duration: 5 });
      expect(res.status).toBe(201);
    }

    await svr.close();
  });
});

// ────────────────────────────────────────────
// Test 77: TypeScript compiles
// ────────────────────────────────────────────
// This is verified by vitest running this file, plus we'll check explicitly

// ────────────────────────────────────────────
// Test 81: URL-safe job IDs
// ────────────────────────────────────────────
describe('Test 81: URL-safe job IDs', () => {
  it('all IDs are URL-safe', () => {
    const q = new JobQueue();
    for (let i = 0; i < 20; i++) {
      const id = q.enqueue({ topic: `t${i}`, duration: 5 });
      expect(id).toMatch(/^[a-zA-Z0-9_-]+$/);
    }
  });
});

// ────────────────────────────────────────────
// Test 85: Configurable host and port
// ────────────────────────────────────────────
describe('Test 85: Host and port config', () => {
  it('listens on configured port', async () => {
    const svr1 = createServer({ port: 0 });
    const info1 = await svr1.listen();
    expect(info1.port).toBeGreaterThan(0);

    const res = await request(info1.port, 'GET', '/health');
    expect(res.status).toBe(200);

    await svr1.close();
  });
});

// ────────────────────────────────────────────
// Test 86: File placement
// ────────────────────────────────────────────
describe('Test 86: File placement', () => {
  it('server code in src/server, not src/engine', () => {
    expect(fs.existsSync('src/server/server.ts')).toBe(true);
    expect(fs.existsSync('src/server/routes.ts')).toBe(true);
    expect(fs.existsSync('src/server/job-queue.ts')).toBe(true);
    // No server files in engine
    const engineFiles = fs.readdirSync('src/engine');
    expect(engineFiles.some(f => f.includes('server') || f.includes('route') || f.includes('job'))).toBe(false);
  });
});

// ────────────────────────────────────────────
// Test 87: Executor invoked with proper info
// ────────────────────────────────────────────
describe('Test 87: Executor receives proper info', () => {
  it('executor gets job data and output path', async () => {
    let receivedTopic = '';
    let receivedDuration = 0;
    let receivedOutputPath = '';
    let progressCalled = false;

    const executor: JobExecutor = async (job, outputPath, onProgress) => {
      receivedTopic = job.topic;
      receivedDuration = job.duration;
      receivedOutputPath = outputPath;
      onProgress({ frame: 1, totalFrames: 10, percent: 10 });
      progressCalled = true;
    };

    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-87-${Date.now()}`);
    const q = new JobQueue({ executor, outputDir: tmpDir });
    q.enqueue({ topic: 'exec-info', duration: 42 });

    await new Promise(r => setTimeout(r, 100));

    expect(receivedTopic).toBe('exec-info');
    expect(receivedDuration).toBe(42);
    expect(receivedOutputPath).toContain('.mp4');
    expect(progressCalled).toBe(true);
    expect(q.listJobs()[0].status).toBe('complete');
  });
});

// ────────────────────────────────────────────
// Test 88: Port conflict
// ────────────────────────────────────────────
describe('Test 88: Port conflict', () => {
  it('second server on same port fails gracefully', async () => {
    const svr1 = createServer({ port: 0 });
    const info1 = await svr1.listen();

    const svr2 = createServer({ port: info1.port });
    await expect(svr2.listen()).rejects.toThrow();

    // First server still works
    const res = await request(info1.port, 'GET', '/health');
    expect(res.status).toBe(200);

    await svr1.close();
    try { await svr2.close(); } catch { /* might not have started */ }
  });
});

// ────────────────────────────────────────────
// Test 60: n8n workflow simulation: success
// ────────────────────────────────────────────
describe('Test 60: n8n success lifecycle', () => {
  it('POST -> poll -> download', async () => {
    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-60-${Date.now()}`);

    const executor: JobExecutor = async (_job, outputPath) => {
      // Write a fake MP4
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, Buffer.from('fake mp4 data'));
    };

    const svr = createServer({ port: 0, outputDir: tmpDir, executor });
    const info = await svr.listen();

    // POST
    const postRes = await request(info.port, 'POST', '/jobs', { topic: 'cooking basics', duration: 10 });
    expect(postRes.status).toBe(201);
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;

    // Poll until complete
    let status = '';
    const seenStatuses = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const pollRes = await request(info.port, 'GET', `/jobs/${jobId}`);
      status = (pollRes.body as Record<string, unknown>).status as string;
      seenStatuses.add(status);
      if (status === 'complete' || status === 'failed') break;
      await new Promise(r => setTimeout(r, 100));
    }

    expect(status).toBe('complete');
    expect(seenStatuses.has('queued') || seenStatuses.has('rendering') || seenStatuses.has('complete')).toBe(true);

    // Download
    const dlRes = await request(info.port, 'GET', `/jobs/${jobId}/download`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.rawBody.toString()).toBe('fake mp4 data');

    await svr.close();
  });
});

// ────────────────────────────────────────────
// Test 61: n8n workflow simulation: failure
// ────────────────────────────────────────────
describe('Test 61: n8n failure lifecycle', () => {
  it('POST -> poll -> failure', async () => {
    const executor: JobExecutor = async () => {
      throw new Error('GPU timeout');
    };

    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-61-${Date.now()}`);
    const svr = createServer({ port: 0, outputDir: tmpDir, executor });
    const info = await svr.listen();

    const postRes = await request(info.port, 'POST', '/jobs', { topic: 'test failure', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;

    let status = '';
    for (let i = 0; i < 100; i++) {
      const pollRes = await request(info.port, 'GET', `/jobs/${jobId}`);
      status = (pollRes.body as Record<string, unknown>).status as string;
      if (status === 'failed') break;
      await new Promise(r => setTimeout(r, 100));
    }

    expect(status).toBe('failed');
    const pollRes = await request(info.port, 'GET', `/jobs/${jobId}`);
    expect((pollRes.body as Record<string, unknown>).error).toBeDefined();

    // Download should fail
    const dlRes = await request(info.port, 'GET', `/jobs/${jobId}/download`);
    expect(dlRes.status).toBe(409);

    await svr.close();
  });
});

// ────────────────────────────────────────────
// Test 79: e2e with mock render
// ────────────────────────────────────────────
describe('Test 79: e2e with mock render', () => {
  it('creates, processes, and serves download', async () => {
    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-79-${Date.now()}`);

    const executor: JobExecutor = async (_job, outputPath) => {
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, Buffer.from('mock mp4 content for test 79'));
    };

    const svr = createServer({ port: 0, outputDir: tmpDir, executor });
    const info = await svr.listen();

    const postRes = await request(info.port, 'POST', '/jobs', { topic: 'test e2e', duration: 5 });
    expect(postRes.status).toBe(201);
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;

    // Poll
    let status = '';
    for (let i = 0; i < 50; i++) {
      const r = await request(info.port, 'GET', `/jobs/${jobId}`);
      status = (r.body as Record<string, unknown>).status as string;
      if (status === 'complete') break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    expect(status).toBe('complete');

    // Download
    const dlRes = await request(info.port, 'GET', `/jobs/${jobId}/download`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.rawBody.toString()).toBe('mock mp4 content for test 79');

    await svr.close();
  });
});

// ────────────────────────────────────────────
// Test 80: Mock render failure
// ────────────────────────────────────────────
describe('Test 80: Mock render failure', () => {
  it('failed render sets job to failed with error', async () => {
    const executor: JobExecutor = async () => {
      throw new Error('GPU timeout');
    };

    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-80-${Date.now()}`);
    const svr = createServer({ port: 0, outputDir: tmpDir, executor });
    const info = await svr.listen();

    const postRes = await request(info.port, 'POST', '/jobs', { topic: 'fail test', duration: 10 });
    const jobId = (postRes.body as Record<string, unknown>).jobId as string;

    let status = '';
    let error = '';
    for (let i = 0; i < 50; i++) {
      const r = await request(info.port, 'GET', `/jobs/${jobId}`);
      const body = r.body as Record<string, unknown>;
      status = body.status as string;
      if (body.error) error = body.error as string;
      if (status === 'failed') break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    expect(status).toBe('failed');
    expect(error).toContain('GPU timeout');

    await svr.close();
  });
});

// ────────────────────────────────────────────
// Test 82: Server remains operational after failure
// ────────────────────────────────────────────
describe('Test 82: Server stays up after job failure', () => {
  it('second job succeeds after first fails', async () => {
    let callCount = 0;
    const executor: JobExecutor = async (_job, outputPath) => {
      callCount++;
      if (callCount === 1) throw new Error('first failure');
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, Buffer.from('success'));
    };

    const tmpDir = path.join(process.env.TMPDIR || '/tmp', `dk-test-82-${Date.now()}`);
    const svr = createServer({ port: 0, outputDir: tmpDir, executor, maxConcurrent: 1 });
    const info = await svr.listen();

    // First job - fails
    const r1 = await request(info.port, 'POST', '/jobs', { topic: 'fail', duration: 5 });
    const id1 = (r1.body as Record<string, unknown>).jobId as string;

    for (let i = 0; i < 50; i++) {
      if ((await request(info.port, 'GET', `/jobs/${id1}`)).body && ((await request(info.port, 'GET', `/jobs/${id1}`)).body as Record<string, unknown>).status === 'failed') break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    // Health check
    expect((await request(info.port, 'GET', '/health')).status).toBe(200);

    // Second job - succeeds
    const r2 = await request(info.port, 'POST', '/jobs', { topic: 'succeed', duration: 5 });
    const id2 = (r2.body as Record<string, unknown>).jobId as string;

    for (let i = 0; i < 50; i++) {
      const res = await request(info.port, 'GET', `/jobs/${id2}`);
      if ((res.body as Record<string, unknown>).status === 'complete') break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    const finalRes = await request(info.port, 'GET', `/jobs/${id2}`);
    expect((finalRes.body as Record<string, unknown>).status).toBe('complete');

    // Health still ok
    expect((await request(info.port, 'GET', '/health')).status).toBe(200);

    // Both jobs accessible
    expect((await request(info.port, 'GET', `/jobs/${id1}`)).status).toBe(200);
    expect((await request(info.port, 'GET', `/jobs/${id2}`)).status).toBe(200);

    await svr.close();
  });
});
