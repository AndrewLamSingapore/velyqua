import type { Session, SupabaseClient } from '@supabase/supabase-js';

type AuthCallback =
  | { kind: 'ignored' }
  | { kind: 'tokens'; accessToken: string; refreshToken: string; recovery: boolean }
  | { kind: 'code'; code: string; recovery: boolean };

export function parseAuthCallback(url: string): AuthCallback {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Invalid authentication link.');
  }
  const params = [parsed.searchParams, new URLSearchParams(parsed.hash.slice(1))];
  const value = (name: string): string | undefined => {
    const values = params.flatMap(part => part.getAll(name));
    if (values.length > 1 && new Set(values).size !== 1) {
      throw new Error('Conflicting authentication link parameters.');
    }
    return values[0];
  };
  if (['error', 'error_code', 'error_description'].some(name => value(name) !== undefined)) {
    throw new Error('Authentication link was rejected. Request a new link.');
  }
  const accessToken = value('access_token');
  const refreshToken = value('refresh_token');
  const code = value('code');
  const recovery = value('type') === 'recovery';
  if (accessToken !== undefined || refreshToken !== undefined) {
    if (!accessToken?.trim() || !refreshToken?.trim() || code !== undefined) {
      throw new Error('Incomplete or ambiguous authentication link.');
    }
    return { kind: 'tokens', accessToken, refreshToken, recovery };
  }
  if (code !== undefined) {
    if (!code.trim()) throw new Error('Incomplete authentication link.');
    return { kind: 'code', code, recovery };
  }
  return { kind: 'ignored' };
}

export type AuthCallbackResult = { kind: 'ignored' } | { kind: 'session' | 'recovery'; session: Session };

export async function createSessionFromUrl(client: SupabaseClient, url: string): Promise<AuthCallbackResult> {
  const callback = parseAuthCallback(url);
  if (callback.kind === 'ignored') return { kind: 'ignored' };
  const { data, error } = callback.kind === 'tokens'
    ? await client.auth.setSession({ access_token: callback.accessToken, refresh_token: callback.refreshToken })
    : await client.auth.exchangeCodeForSession(callback.code);
  if (error) throw error;
  if (!data.session?.user.id || !data.session.access_token) throw new Error('Authentication session was not established.');
  return { kind: callback.recovery ? 'recovery' : 'session', session: data.session };
}
