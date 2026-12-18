import { describe, expect, it, vi } from 'vitest';
import { createAccountStorageFence, createPersistentDeletionMarker, createBrowserAccountCoordinator } from './accountStorageFence';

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


describe('deletion failure isolation', () => {
  it('keeps a failed deletion fenced without blocking a peer account or its subsequent writes', async () => {
    const fence = createAccountStorageFence();
    const peer = vi.fn(async () => 'peer preserved');
    await expect(fence.remove('owner-a', async () => { throw new Error('interrupted cleanup'); })).rejects.toThrow('interrupted cleanup');
    await expect(fence.run('owner-a', async () => 'resurrected')).rejects.toThrow('closed for deletion');
    await expect(fence.run('owner-b', peer)).resolves.toBe('peer preserved');
    await expect(fence.remove('owner-a', async () => 'cleanup retried')).resolves.toBe('cleanup retried');
    await expect(fence.run('owner-b', peer)).resolves.toBe('peer preserved');
    expect(peer).toHaveBeenCalledTimes(2);
  });
});


describe('persistent deletion marker adapter', () => {
  it('retains owner-specific admission denial across adapter reconstruction', async () => {
    const bytes = new Map<string, string>();
    const storage = { getItem: async (key: string) => bytes.get(key) ?? null, setItem: async (key: string, value: string) => { bytes.set(key, value); } };
    await createPersistentDeletionMarker(storage).close('owner/a');
    const restarted = createPersistentDeletionMarker(storage);
    await expect(restarted.requireOpen('owner/a')).rejects.toThrow('closed for deletion');
    await expect(restarted.requireOpen('owner/b')).resolves.toBeUndefined();
  });
  it('propagates unavailable storage rather than granting admission', async () => {
    const marker = createPersistentDeletionMarker({ getItem: async () => { throw new Error('storage unavailable'); }, setItem: async () => { throw new Error('storage unavailable'); } });
    await expect(marker.requireOpen('owner')).rejects.toThrow('storage unavailable');
    await expect(marker.close('owner')).rejects.toThrow('storage unavailable');
  });
});


describe('browser account coordinator contract', () => {
  it('uses the same owner lock across independently constructed coordinators', async () => {
    const request = vi.fn(async (_name: string, task: () => Promise<unknown>) => task());
    const locks = { request: request as <T>(name: string, task: () => Promise<T>) => Promise<T> };
    await createBrowserAccountCoordinator(locks)('owner/a', async () => 1);
    await createBrowserAccountCoordinator(locks)('owner/a', async () => 2);
    await createBrowserAccountCoordinator(locks)('owner/b', async () => 3);
    expect(request.mock.calls.map(call => call[0])).toEqual(['velyqua:account-storage:v1:owner%2Fa', 'velyqua:account-storage:v1:owner%2Fa', 'velyqua:account-storage:v1:owner%2Fb']);
  });
  it('does not execute uncoordinated operations when locks are unavailable', async () => {
    const task = vi.fn(async () => 1);
    await expect(createBrowserAccountCoordinator(undefined)('owner', task)).rejects.toThrow('coordination unavailable');
    expect(task).not.toHaveBeenCalled();
  });
});
