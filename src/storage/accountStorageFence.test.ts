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


describe('coordinated deletion across independent clients', () => {
  it('drains a delayed writer, denies resurrection and preserves peer progress', async () => {
    const tails = new Map<string, Promise<void>>();
    const locks = { request<T>(name: string, task: () => Promise<T>): Promise<T> {
      const result = (tails.get(name) ?? Promise.resolve()).then(task);
      tails.set(name, result.then(() => undefined, () => undefined));
      return result;
    } };
    const bytes = new Map<string, string>();
    const storage = { getItem: async (key: string) => bytes.get(key) ?? null, setItem: async (key: string, value: string) => { bytes.set(key, value); } };
    const first = createBrowserAccountCoordinator(locks);
    const second = createBrowserAccountCoordinator(locks);
    const marker = createPersistentDeletionMarker(storage);
    let release!: () => void;
    let entered!: () => void;
    const waiting = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    const write = first('tank:owner-a', async () => {
      await marker.requireOpen('owner-a'); entered(); await waiting; bytes.set('tank-a', 'old');
    });
    await started;
    const deletion = second('tank:owner-a', async () => {
      await marker.close('owner-a'); bytes.delete('tank-a');
    });
    const late = first('tank:owner-a', async () => {
      await marker.requireOpen('owner-a'); bytes.set('tank-a', 'resurrected');
    });
    const rejected = expect(late).rejects.toThrow('closed for deletion');
    await second('tank:owner-b', async () => { await marker.requireOpen('owner-b'); bytes.set('tank-b', 'preserved'); });
    release(); await write; await deletion; await rejected;
    expect(bytes.has('tank-a')).toBe(false);
    expect(bytes.get('tank-b')).toBe('preserved');
  });
});


describe('persistent cleanup lifecycle', () => {
  it('distinguishes interrupted cleanup from completed cleanup across restart without reopening access', async () => {
    const bytes = new Map<string, string>();
    const storage = { getItem: async (key: string) => bytes.get(key) ?? null, setItem: async (key: string, value: string) => { bytes.set(key, value); } };
    await createPersistentDeletionMarker(storage).close('owner-a');
    const restarted = createPersistentDeletionMarker(storage);
    expect(await restarted.needsCleanup('owner-a')).toBe(true);
    expect(await restarted.needsCleanup('owner-b')).toBe(false);
    await restarted.complete('owner-a');
    const recovered = createPersistentDeletionMarker(storage);
    expect(await recovered.needsCleanup('owner-a')).toBe(false);
    await expect(recovered.requireOpen('owner-a')).rejects.toThrow('closed for deletion');
    await expect(recovered.requireOpen('owner-b')).resolves.toBeUndefined();
  });
});


it('blocks access but never authorizes cleanup from an unrecognized marker', async () => {
  const storage = { getItem: async () => 'corrupt-marker', setItem: vi.fn(async () => {}) };
  const marker = createPersistentDeletionMarker(storage);
  await expect(marker.requireOpen('owner')).rejects.toThrow('closed for deletion');
  await expect(marker.needsCleanup('owner')).rejects.toThrow('manual recovery review required');
  expect(storage.setItem).not.toHaveBeenCalled();
});
