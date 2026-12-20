import { describe, expect, it, vi } from 'vitest';
import { flushPrimeExperimentOutbox } from './primeOutboxTransport';
import { syncPrimeOwnerBridge, primeBridgeConfigured } from './primeCloudBridge';
import type { SupabaseClient } from '@supabase/supabase-js';

describe('retired integration boundaries', () => {
  it('never reads, transmits, acknowledges or consumes outbox retries', async () => {
    const store = { list: vi.fn(async () => []), acknowledge: vi.fn(async () => {}), fail: vi.fn(async () => {}) };
    const fetcher = vi.fn(async () => { throw new Error('unexpected network'); });
    for (const config of [
      { baseUrl: 'https://legacy.example.test', token: 'synthetic', fetcher },
      { endpointUrl: 'https://legacy.example.test/api/events', token: 'synthetic', fetcher },
    ]) {
      await expect(flushPrimeExperimentOutbox('owner-1', config, store)).rejects.toThrow(/retired/);
    }
    for (const fn of [store.list, store.acknowledge, store.fail, fetcher]) expect(fn).not.toHaveBeenCalled();
  });

  it('never obtains a session or fetches legacy experiments', async () => {
    const getSession = vi.fn();
    const fetcher = vi.fn(async () => { throw new Error('unexpected network'); });
    const client = { auth: { getSession } } as unknown as SupabaseClient;
    expect(primeBridgeConfigured('https://legacy.example.test')).toBe(false);
    await expect(syncPrimeOwnerBridge(client, 'owner-1', 'https://legacy.example.test', fetcher)).rejects.toThrow(/retired/);
    expect(getSession).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
