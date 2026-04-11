import { JobQueue } from '../src/server/job-queue.js';
import { createServer } from '../src/server/server.js';
import { createServer as cs2, JobQueue as JQ2 } from '../src/server/index.js';

// Test 5-8: JobQueue basics
const q = new JobQueue();
const id1 = q.enqueue({ topic: 'deep sea creatures', duration: 60 });
const j1 = q.getJob(id1);
const id2 = q.enqueue({ topic: 'space', duration: 30 });
const j2 = q.getJob(id2);

const results: Record<string, boolean> = {};
results['t5_class'] = typeof q.enqueue === 'function' && typeof q.getJob === 'function' && typeof q.getStatus === 'function';
results['t6_enqueue'] = id1.length > 0 && j1?.status === 'queued' && id1 !== id2 && !!j2;
results['t7_fields'] = j1?.topic === 'deep sea creatures' && j1?.duration === 60 && j1?.createdAt instanceof Date;

// Test 8: 100 unique IDs
const q2 = new JobQueue();
const ids = new Set<string>();
for (let i = 0; i < 100; i++) ids.add(q2.enqueue({ topic: `t${i}`, duration: 10 }));
results['t8_unique'] = ids.size === 100;

// Test 9: Status transitions
const q3 = new JobQueue();
const id3 = q3.enqueue({ topic: 'test', duration: 10 });
results['t9_queued'] = q3.getStatus(id3) === 'queued';
q3.updateStatus(id3, 'rendering');
results['t9_rendering'] = q3.getStatus(id3) === 'rendering';
q3.updateStatus(id3, 'complete', { outputPath: '/tmp/test.mp4' });
results['t9_complete'] = q3.getStatus(id3) === 'complete';
results['t9_outputPath'] = q3.getJob(id3)?.outputPath === '/tmp/test.mp4';

// Test 10: Failed path
const q4 = new JobQueue();
const id4 = q4.enqueue({ topic: 'fail', duration: 10 });
q4.updateStatus(id4, 'rendering');
q4.updateStatus(id4, 'failed', { error: 'GPU timeout' });
results['t10_failed'] = q4.getStatus(id4) === 'failed';
results['t10_error'] = q4.getJob(id4)?.error === 'GPU timeout';

// Test 11: Progress updates
const q5 = new JobQueue();
const id5 = q5.enqueue({ topic: 'prog', duration: 10 });
q5.updateStatus(id5, 'rendering');
q5.updateProgress(id5, { frame: 50, totalFrames: 100, percent: 50 });
const j5 = q5.getJob(id5);
results['t11_progress'] = j5?.progress?.frame === 50 && j5?.progress?.totalFrames === 100 && j5?.progress?.percent === 50;

// Test 12: Non-existent
results['t12_undefined'] = q.getJob('nonexistent') === undefined && q.getStatus('nonexistent') === undefined;

// Test 14: List jobs
const q6 = new JobQueue();
q6.enqueue({ topic: 'a', duration: 10 });
q6.enqueue({ topic: 'b', duration: 20 });
q6.enqueue({ topic: 'c', duration: 30 });
results['t14_list'] = q6.listJobs().length === 3;

// Test 16: createServer
const svr = createServer({ port: 0 });
results['t16_server'] = typeof svr.listen === 'function' && typeof svr.close === 'function';

// Test 40: barrel exports
results['t40_barrel'] = typeof cs2 === 'function' && typeof JQ2 === 'function';

// Test 55: cleanup
const q7 = new JobQueue();
const id7 = q7.enqueue({ topic: 'cleanup', duration: 10 });
q7.updateStatus(id7, 'complete', { outputPath: '/tmp/nonexist.mp4' });
results['t55_remove'] = q7.removeJob(id7) && q7.getJob(id7) === undefined;

// Test 71: cleanup non-existent
results['t71_remove_ne'] = q7.removeJob('nonexistent') === false;

// Test 72: update non-existent
results['t72_update_ne'] = q3.updateStatus('nonexistent', 'rendering') === false;

// Test 81: URL-safe IDs
const q8 = new JobQueue();
const urlIds: string[] = [];
for (let i = 0; i < 20; i++) urlIds.push(q8.enqueue({ topic: `t${i}`, duration: 5 }));
results['t81_urlsafe'] = urlIds.every(id => /^[a-zA-Z0-9_-]+$/.test(id));

process.stdout.write(JSON.stringify(results, null, 2));
