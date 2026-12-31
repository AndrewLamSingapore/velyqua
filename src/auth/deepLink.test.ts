import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSessionFromUrl } from './deepLink';

const callback = 'velyqua://auth/callback';
function fixture() {
  const setSession = vi.fn().mockResolvedValue({ error: null });
  const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null });
  return { setSession, exchangeCodeForSession, client: { auth: { setSession, exchangeCodeForSession } } as unknown as SupabaseClient };
}

describe('native authentication callbacks', () => {
  it('accepts token confirmation and recovery fragment', async () => {
    const f = fixture();
    expect(await createSessionFromUrl(f.client, callback + '#access_token=abc&refresh_token=def&type=signup')).toBe('session');
    expect(await createSessionFromUrl(f.client, callback + '#access_token=ghi&refresh_token=jkl&type=recovery')).toBe('recovery');
    expect(f.setSession.mock.calls).toEqual([[{ access_token: 'abc', refresh_token: 'def' }], [{ access_token: 'ghi', refresh_token: 'jkl' }]]);
    expect(f.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it('accepts a decoded PKCE code and recovery type', async () => {
    const f = fixture();
    expect(await createSessionFromUrl(f.client, callback + '?code=abc%2Bdef#type=recovery')).toBe('recovery');
    expect(f.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith('abc+def');
    expect(f.setSession).not.toHaveBeenCalled();
  });
  it.each(['https://example.invalid/auth/callback?code=abc', 'velyqua://other/callback?code=abc', callback + '/other?code=abc', callback, callback + '?unrelated=yes'])('ignores unrelated/empty link %s', async (url) => {
    const f = fixture();
    expect(await createSessionFromUrl(f.client, url)).toBe('ignored');
    expect(f.setSession).not.toHaveBeenCalled();
    expect(f.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it.each(['?code=abc#code=def', '?code=abc&%63ode=abc', '#access_token=abc', '#refresh_token=def', '?code=abc#access_token=abc&refresh_token=def', '?code=%ZZ', '?code=', '?code=a+b', '?code=abc#error_code=expired', '?error_description=private-data'])('rejects invalid callback %s without auth mutation', async (suffix) => {
    const f = fixture();
    await expect(createSessionFromUrl(f.client, callback + suffix)).rejects.toThrow('This secure link is invalid.');
    expect(f.setSession).not.toHaveBeenCalled();
    expect(f.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it('does not surface underlying error contents', async () => {
    const f = fixture();
    f.exchangeCodeForSession.mockResolvedValue({ error: new Error('sensitive fixture') });
    await expect(createSessionFromUrl(f.client, callback + '?code=abc')).rejects.toThrow('This secure link is invalid.');
  });
});
