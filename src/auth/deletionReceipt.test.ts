import { describe, expect, it, vi } from 'vitest';
import { verifyAccountDeletionReceipt } from './deletionReceipt';

const claims = { version: 1, purpose: 'account-deletion', issuer: 'trusted', accountId: 'owner-a', receiptId: 'receipt-1', deleted: true };
describe('deletion receipt claim binding', () => {
  it('accepts only matching verified claims', async () => {
    expect(await verifyAccountDeletionReceipt('owner-a', 'signed', 'trusted', async () => claims)).toBe(true);
    for (const change of [{ accountId: 'owner-b' }, { issuer: 'other' }, { purpose: 'login' }, { deleted: false }, { version: 2 }, { receiptId: '' }]) {
      expect(await verifyAccountDeletionReceipt('owner-a', 'signed', 'trusted', async () => ({ ...claims, ...change }))).toBe(false);
    }
  });
  it('does not accept an unverifiable receipt', async () => {
    await expect(verifyAccountDeletionReceipt('owner-a', 'bad', 'trusted', async () => { throw new Error('invalid signature'); })).rejects.toThrow('invalid signature');
    const verify = vi.fn(async () => claims);
    expect(await verifyAccountDeletionReceipt('owner-a', '', 'trusted', verify)).toBe(false);
    expect(verify).not.toHaveBeenCalled();
  });
});
