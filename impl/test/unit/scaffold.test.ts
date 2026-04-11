import { describe, it, expect } from 'vitest';

describe('scaffold', () => {
  it('should import src/index.ts without error', async () => {
    const mod = await import('../../src/index.js');
    expect(mod).toBeDefined();
  });

  it('vitest is configured and running', () => {
    expect(true).toBe(true);
  });
});
