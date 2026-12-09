import { describe, expect, it } from 'vitest';
import { changedSince, createCommitQueue } from './commitQueue';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

describe('owner-local commit queue', () => {
  it('waits for the preceding durable write before reading the next base', async () => {
    const queue = createCommitQueue();
    const gate = deferred();
    let records: string[] = [];
    const first = queue.run(async () => { await gate.promise; records = [...records, 'a']; });
    const second = queue.run(() => { records = [...records, 'b']; });
    await Promise.resolve();
    expect(records).toEqual([]);
    gate.resolve();
    await Promise.all([first, second]);
    expect(records).toEqual(['a', 'b']);
  });
  it('does not poison later writes after a failed commit', async () => {
    const queue = createCommitQueue();
    const failed = queue.run(() => { throw new Error('disk failure'); });
    const next = queue.run(() => 42);
    await expect(failed).rejects.toThrow('disk failure');
    expect(await next).toBe(42);
  });
  it('recognizes a new object with the same timestamp', () => {
    const before = { localUpdatedAt: 'same millisecond' };
    expect(changedSince(before, before)).toBe(false);
    expect(changedSince(before, { ...before })).toBe(true);
  });
  it('separate owner queues do not share a tail', async () => {
    const gate = deferred();
    const a = createCommitQueue();
    const b = createCommitQueue();
    const first = a.run(() => gate.promise);
    try { expect(await b.run(() => 'owner-b')).toBe('owner-b'); }
    finally { gate.resolve(); await first; }
  });
});
