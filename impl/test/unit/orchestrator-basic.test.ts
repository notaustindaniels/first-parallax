import { describe, it, expect } from 'vitest';
import { Orchestrator, OrchestratorError, renderFromFile } from '../../src/engine/orchestrator.js';

describe('OBJ-035 Orchestrator exports', () => {
  it('Test 1: exports Orchestrator class, OrchestratorError, renderFromFile', () => {
    expect(typeof Orchestrator).toBe('function');
    expect(Orchestrator.prototype).toBeDefined();
    expect(typeof OrchestratorError).toBe('function');
    expect(typeof renderFromFile).toBe('function');
    // OrchestratorError extends Error
    var err = new OrchestratorError('RENDER_FAILED', 'test');
    expect(err instanceof Error).toBe(true);
    expect(err instanceof OrchestratorError).toBe(true);
  });

  it('Test 3: OrchestratorError has code, frame, cause, validationErrors', () => {
    var inner = new Error('inner');
    var err = new OrchestratorError('MANIFEST_INVALID', 'test error', {
      frame: 5,
      cause: inner,
      validationErrors: [{ path: '', code: 'SCHEMA_VALIDATION', message: 'bad', severity: 'error' }],
    });
    expect(err.code).toBe('MANIFEST_INVALID');
    expect(err.frame).toBe(5);
    expect(err.cause).toBe(inner);
    expect(err.cause!.message).toBe('inner');
    expect(err.validationErrors).toHaveLength(1);
    expect(err instanceof Error).toBe(true);
    expect(err instanceof OrchestratorError).toBe(true);
    expect(err.message).toBe('test error');
  });

  it('Test 4: OrchestratorError defaults frame to -1', () => {
    var err = new OrchestratorError('RENDER_FAILED', 'no frame info');
    expect(err.frame).toBe(-1);
    expect(err.cause).toBeUndefined();
    expect(err.validationErrors).toBeUndefined();
  });
});
