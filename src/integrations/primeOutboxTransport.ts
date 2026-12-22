import type { IntegrationOutboxOperation } from '../storage/sqliteExperimentStore';

type FetchResponse = {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
};

type Fetcher = (url: string, init: {
  method: 'POST';
  headers: Record<string, string>;
  body: string;
}) => Promise<FetchResponse>;

export type PrimeTransportConfig = {
  baseUrl?: string;
  endpointUrl?: string;
  token: string;
  batchSize?: number;
  fetcher?: Fetcher;
};

export type PrimeOutboxStore = {
  list(accountId: string): Promise<IntegrationOutboxOperation[]>;
  acknowledge(accountId: string, operationId: string): Promise<void>;
  fail(accountId: string, operationId: string, message: string): Promise<void>;
};

export type PrimeOutboxFlushResult = {
  attempted: number;
  delivered: number;
  failed: number;
  remaining: number;
  deadLettered: number;
  status: 'idle' | 'delivered' | 'blocked';
};

/** Retired compatibility entry point: never reads, sends or mutates the outbox. */
export async function flushPrimeExperimentOutbox(
  _accountId: string,
  _config: PrimeTransportConfig,
  _store?: PrimeOutboxStore,
): Promise<PrimeOutboxFlushResult> {
  throw new Error('Legacy outbox transport retired. A qualified ORQEVIA integration is required.');
}
