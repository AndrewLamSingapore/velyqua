import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSessionFromUrl, parseAuthCallback } from './deepLink';

describe('authentication callback parsing', () => {
  it('supports both native token recovery and PKCE code callbacks', () => {
    expect(parseAuthCallback('velyqua://auth/callback#access_token=fixture-a&refresh_token=fixture-r&type=recovery'))
      .toEqual({ kind: 'tokens', accessToken: 'fixture-a', refreshToken: 'fixture-r', recovery: true });
    expect(parseAuthCallback('https://fixture.invalid/auth?code=fixture%2Bcode'))
      .toEqual({ kind: 'code', code: 'fixture+code', recovery: false });
    expect(parseAuthCallback('https://fixture.invalid/?view=tank')).toEqual({ kind: 'ignored' });
  });
  it('rejects partial, ambiguous and conflicting credentials before auth calls', async () => {
    const setSession = vi.fn();
    const exchangeCodeForSession = vi.fn();
    const client = { auth: { setSession, exchangeCodeForSession } } as unknown as SupabaseClient;
    for (const url of [
      'velyqua://auth#access_token=fixture',
      'velyqua://auth?code=a#code=b',
      'velyqua://auth?code=a&access_token=b&refresh_token=c',
      'velyqua://auth?code=',
      'velyqua://auth?error_code=fixture&code=a'
    ]) {
      await expect(createSessionFromUrl(client, url)).rejects.toThrow();
    }
    expect(setSession).not.toHaveBeenCalled();
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it('dispatches exactly one auth method for a valid callback', async () => {
    const setSession = vi.fn().mockResolvedValue({ error: null });
    const fixture = { user: { id: 'fixture-owner' }, access_token: 'fixture-token' };
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null, data: { session: fixture } });
    const client = { auth: { setSession, exchangeCodeForSession } } as unknown as SupabaseClient;
    await expect(createSessionFromUrl(client, 'velyqua://auth?code=fixture&type=recovery')).resolves.toEqual({ kind: 'recovery', session: fixture });
    expect(exchangeCodeForSession).toHaveBeenCalledOnce();
    expect(exchangeCodeForSession).toHaveBeenCalledWith('fixture');
    expect(setSession).not.toHaveBeenCalled();
  });
  it('does not report recovery when the exchange returns no authenticated session', async () => {
    const client = { auth: { exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null, data: { session: null } }) } } as unknown as SupabaseClient;
    await expect(createSessionFromUrl(client, 'velyqua://auth?code=fixture&type=recovery')).rejects.toThrow('Authentication session was not established.');
  });
});
