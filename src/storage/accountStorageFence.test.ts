import { describe, expect, it, vi } from 'vitest';
import { createAccountStorageFence } from './accountStorageFence';

describe('account storage deletion fence', () => {
  it('drains a running write, rejects queued and future writes, and allows another owner', async () => {
    const fence = createAccountStorageFence();
    const order: string[] = [];
    let entered!: () => void;
    let release!: () => void;
    const started = new Promise<void>(resolve => { entered = resolve; });
    const waiting = new Promise<void>(resolve => { release = resolve; });
    const running = fence.run('a', async () => { entered(); await waiting; order.push('write'); });
    await started;
    const queuedTask = vi.fn(async () => {});
    const queued = fence.run('a', queuedTask);
    const queuedRejection = expect(queued).rejects.toThrow('closed for deletion');
    const removal = fence.remove('a', async () => { order.push('remove'); });
    await fence.run('b', async () => { order.push('peer'); });
    await expect(fence.run('a', async () => {})).rejects.toThrow('closed for deletion');
    expect(order).toEqual(['peer']);
    release();
    await running;
    await queuedRejection;
    await removal;
    expect(queuedTask).not.toHaveBeenCalled();
    expect(order).toEqual(['peer', 'write', 'remove']);
    await expect(fence.run('a', async () => {})).rejects.toThrow('closed for deletion');
  });
  it('retains the fence after cleanup failure and permits explicit cleanup retry', async () => {
    const fence = createAccountStorageFence();
    await expect(fence.remove('a', async () => { throw new Error('unavailable'); })).rejects.toThrow('unavailable');
    await expect(fence.run('a', async () => {})).rejects.toThrow('closed for deletion');
    await expect(fence.remove('a', async () => 'removed')).resolves.toBe('removed');
  });
});
