import type { SupabaseClient } from '@supabase/supabase-js';
import type { PrimeOutboxFlushResult } from './primeOutboxTransport';

export type PrimeBridgeSyncResult = {
  discovered: number;
  imported: number;
  outbound: PrimeOutboxFlushResult;
};

type BridgeFetcher = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Compatibility boundary only. No predecessor network or storage operations. */
export async function syncPrimeOwnerBridge(
  _client: SupabaseClient,
  _accountId: string,
  _bridgeBaseUrl: string,
  _fetcher?: BridgeFetcher,
): Promise<PrimeBridgeSyncResult> {
  throw new Error('Legacy owner bridge retired. A qualified ORQEVIA integration is required.');
}

export function primeBridgeConfigured(_value: string | undefined): _value is string {
  return false;
}

export type { PrimeExperimentSpec } from './primeExperiment';
