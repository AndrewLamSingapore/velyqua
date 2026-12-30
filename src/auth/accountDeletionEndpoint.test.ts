import { describe, expect, it, vi } from 'vitest';
import { handleAccountDeletion } from '../../supabase/functions/delete-account/handler';

const fixture = () => ({
  authenticate: vi.fn(async (_authorization: string): Promise<string | null> => 'authenticated-owner'),
  deleteUser: vi.fn(async (_id: string): Promise<void> => {})
});
const request = (method: string, body?: string, authorization = 'Bearer test-token') => new Request('https://example.invalid/delete-account', {
  method, headers: { Authorization: authorization, 'Content-Type': 'application/json' },
  ...(body === undefined ? {} : { body })
});

describe('account deletion endpoint boundary', () => {
  it('handles preflight and rejects unsupported methods before authentication', async () => {
    const backend = fixture();
    const preflight = await handleAccountDeletion(request('OPTIONS'), backend);
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const response = await handleAccountDeletion(request(method), backend);
      expect(response.status).toBe(405);
    }
    expect(backend.authenticate).not.toHaveBeenCalled();
    expect(backend.deleteUser).not.toHaveBeenCalled();
  });
  it('rejects malformed and unconfirmed requests without deletion', async () => {
    const backend = fixture();
    for (const raw of ['null','[]','{bad','"DELETE"','{}','{"confirmation":"delete"}']) {
      expect((await handleAccountDeletion(request('POST',raw),backend)).status).toBe(400);
    }
    expect((await handleAccountDeletion(request('POST','{"confirmation":"DELETE"}','invalid'),backend)).status).toBe(401);
    expect(backend.authenticate).not.toHaveBeenCalled();
    expect(backend.deleteUser).not.toHaveBeenCalled();
  });
  it('deletes only the authenticated caller and emits the exact client receipt', async () => {
    const backend = fixture();
    const response = await handleAccountDeletion(request('POST','{"confirmation":"DELETE","user_id":"other"}'),backend);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({deleted:true});
    expect(backend.deleteUser).toHaveBeenCalledExactlyOnceWith('authenticated-owner');
  });
  it('rejects a mismatched owner precondition without deletion', async () => {
    const backend = fixture();
    for (const expected_owner of ['other', null, 123]) {
      const response = await handleAccountDeletion(request('POST', JSON.stringify({ confirmation: 'DELETE', expected_owner })), backend);
      expect(response.status).toBe(409);
    }
    expect(backend.deleteUser).not.toHaveBeenCalled();
    const response = await handleAccountDeletion(request('POST', JSON.stringify({ confirmation: 'DELETE', expected_owner: 'authenticated-owner' })), backend);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true });
    expect(backend.deleteUser).toHaveBeenCalledExactlyOnceWith('authenticated-owner');
  });
  it('fails closed for rejected identity and conceals internal error details', async () => {
    const backend = fixture();
    backend.authenticate.mockResolvedValueOnce(null);
    expect((await handleAccountDeletion(request('POST','{"confirmation":"DELETE"}'),backend)).status).toBe(401);
    expect(backend.deleteUser).not.toHaveBeenCalled();
    backend.deleteUser.mockRejectedValueOnce(new Error('private backend diagnostic'));
    const response = await handleAccountDeletion(request('POST','{"confirmation":"DELETE"}'),backend);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({error:'Account deletion could not be confirmed.'});
  });
});
