import { describe, expect, it } from 'vitest';
import { captureOwnerToken } from './ownerSession';

const session = (id = 'owner-a', token = 'fixture-token-a') => ({ user: { id }, access_token: token });
describe('owner-bound data token', () => {
  it('rejects a mismatched owner', () => {
    expect(() => captureOwnerToken('owner-b', session(), () => true)).toThrow();
  });
  it('rejects a missing owner or blank token', () => {
    expect(() => captureOwnerToken('', session(''), () => true)).toThrow();
    expect(() => captureOwnerToken('owner-a', session('owner-a', ' '), () => true)).toThrow();
  });
  it('does not follow changes to a shared session object', async () => {
    const current = session();
    const token = captureOwnerToken('owner-a', current, () => true);
    current.user.id = 'owner-b';
    current.access_token = 'fixture-token-b';
    expect(await token()).toBe('fixture-token-a');
  });
  it('rejects an operation after the owner lifecycle ends', async () => {
    let active = true;
    const token = captureOwnerToken('owner-a', session(), () => active);
    expect(await token()).toBe('fixture-token-a');
    active = false;
    await expect(token()).rejects.toThrow();
  });
  it('rejects creation for an inactive owner', () => {
    expect(() => captureOwnerToken('owner-a', session(), () => false)).toThrow();
  });
});
