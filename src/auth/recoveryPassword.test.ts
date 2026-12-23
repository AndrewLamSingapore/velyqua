import { describe, expect, it, vi } from 'vitest';
import { recoverOwnerPassword } from './recoveryPassword';

function fixture() {
  let active = true;
  const session = { user: { id: 'owner-a' }, access_token: 'fixture-a' };
  const verifyOwner = vi.fn(async (_token: string) => 'owner-a' as string | null);
  const transport = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ id: 'owner-a' }), { status: 200 }));
  const options = { session, password: 'fixture-password', active: () => active, verifyOwner, url: 'https://fixture.invalid/', publishableKey: 'public-fixture', transport };
  return { options, transport, verifyOwner, retire: () => { active = false; } };
}
describe('owner-bound recovery password mutation', () => {
  it('pins the verified credential to the password update', async () => {
    const f = fixture();
    expect(await recoverOwnerPassword(f.options)).toBe(true);
    expect(f.verifyOwner).toHaveBeenCalledWith('fixture-a');
    expect(f.transport).toHaveBeenCalledWith('https://fixture.invalid/auth/v1/user', {
      method: 'PUT',
      headers: { apikey: 'public-fixture', Authorization: 'Bearer fixture-a', 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'fixture-password' })
    });
  });
  it('rejects a retired view before verification or dispatch', async () => {
    const f = fixture(); f.retire();
    await expect(recoverOwnerPassword(f.options)).rejects.toThrow('Recovery session changed');
    expect(f.verifyOwner).not.toHaveBeenCalled();
    expect(f.transport).not.toHaveBeenCalled();
  });
  it('rejects an owner mismatch or a switch during verification', async () => {
    const f = fixture();
    f.verifyOwner.mockResolvedValueOnce('owner-b');
    await expect(recoverOwnerPassword(f.options)).rejects.toThrow('Recovery session changed');
    f.verifyOwner.mockImplementationOnce(async () => { f.retire(); return 'owner-a'; });
    await expect(recoverOwnerPassword(f.options)).rejects.toThrow('Recovery session changed');
    expect(f.transport).not.toHaveBeenCalled();
  });
  it('does not adopt a changed shared token or report success to a retired view', async () => {
    const f = fixture();
    f.transport.mockImplementationOnce(async () => {
      f.options.session.access_token = 'fixture-b';
      f.retire();
      return new Response(JSON.stringify({ id: 'owner-a' }), { status: 200 });
    });
    expect(await recoverOwnerPassword(f.options)).toBe(false);
    expect(f.transport.mock.calls[0]?.[1]?.headers).toMatchObject({ Authorization: 'Bearer fixture-a' });
  });
  it('rejects a mismatched or missing response identity and failed requests', async () => {
    const f = fixture();
    for (const receipt of [{ id: 'owner-b' }, {}]) {
      f.transport.mockResolvedValueOnce(new Response(JSON.stringify(receipt), { status: 200 }));
      await expect(recoverOwnerPassword(f.options)).rejects.toThrow('receipt could not be verified');
    }
    f.transport.mockResolvedValueOnce(new Response('', { status: 401 }));
    await expect(recoverOwnerPassword(f.options)).rejects.toThrow('could not be confirmed');
  });
});
