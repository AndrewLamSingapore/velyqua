import { describe, expect, it, vi } from 'vitest';
import { completeAccountDeletion, deletionAuthorization } from './accountDeletion';

function fixture() {
  return {
    request: vi.fn(async () => ({ data: { deleted: true } as unknown, error: null as unknown })),
    removeLocal: vi.fn(async () => {}),
    signOut: vi.fn(async () => ({ error: null as unknown }))
  };
}

describe('account deletion receipt and local completion', () => {
  it('does not remove local data or sign out without an explicit receipt', async () => {
    for (const data of [null, {}, { deleted: false }, { deleted: 'true' }]) {
      const operations = fixture();
      operations.request.mockResolvedValue({ data, error: null });
      await expect(completeAccountDeletion(operations)).rejects.toThrow('did not confirm');
      expect(operations.removeLocal).not.toHaveBeenCalled();
      expect(operations.signOut).not.toHaveBeenCalled();
    }
  });
  it('preserves local data if the cloud request fails', async () => {
    const operations = fixture();
    operations.request.mockResolvedValue({ data: null, error: new Error('offline') });
    await expect(completeAccountDeletion(operations)).rejects.toThrow('offline');
    expect(operations.removeLocal).not.toHaveBeenCalled();
    expect(operations.signOut).not.toHaveBeenCalled();
  });
  it('reports successful local cleanup and sign-out only after confirmation', async () => {
    const operations = fixture();
    expect(await completeAccountDeletion(operations)).toEqual({ localDataRemoved: true, signedOut: true });
    expect(operations.removeLocal).toHaveBeenCalledOnce();
    expect(operations.signOut).toHaveBeenCalledOnce();
  });
  it('distinguishes local cleanup failure from confirmed cloud deletion', async () => {
    const operations = fixture();
    operations.removeLocal.mockRejectedValue(new Error('storage unavailable'));
    expect(await completeAccountDeletion(operations)).toEqual({ localDataRemoved: false, signedOut: true });
    expect(operations.signOut).toHaveBeenCalledOnce();
  });
  it('does not claim local sign-out succeeded when it returns or throws an error', async () => {
    for (const throws of [false, true]) {
      const operations = fixture();
      if (throws) operations.signOut.mockRejectedValue(new Error('offline'));
      else operations.signOut.mockResolvedValue({ error: new Error('offline') });
      expect(await completeAccountDeletion(operations)).toEqual({ localDataRemoved: true, signedOut: false });
    }
  });
});

describe('owner-bound deletion authorization', () => {
  it('rejects absent, switched and incomplete sessions before dispatch', () => {
    for (const session of [null, { user: { id: 'other' }, access_token: 'fixture' }, { user: { id: 'owner' }, access_token: '' }]) {
      expect(() => deletionAuthorization('owner', session)).toThrow('Account changed');
    }
  });
  it('binds the destructive request to the verified owner token', () => {
    expect(deletionAuthorization('owner', { user: { id: 'owner' }, access_token: 'fixture-token' })).toBe('Bearer fixture-token');
  });
});
