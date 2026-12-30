/** Receipt verification contract. The verifier must use a pinned trusted issuer key,
 * not a key supplied by the receipt. No local marker is proof of deletion.
 */
export type VerifiedDeletionClaims = {
  version: 1;
  purpose: 'account-deletion';
  issuer: string;
  accountId: string;
  receiptId: string;
  deleted: true;
};

export async function verifyAccountDeletionReceipt(
  accountId: string,
  receipt: string,
  expectedIssuer: string,
  verifySignature: (receipt: string) => Promise<unknown>,
): Promise<boolean> {
  if (!accountId.trim() || !receipt.trim() || !expectedIssuer.trim()) return false;
  const claims = await verifySignature(receipt);
  if (!claims || typeof claims !== 'object') return false;
  const value = claims as Partial<VerifiedDeletionClaims>;
  return value.version === 1 && value.purpose === 'account-deletion' &&
    value.issuer === expectedIssuer && value.accountId === accountId &&
    typeof value.receiptId === 'string' && value.receiptId.trim().length > 0 &&
    value.deleted === true;
}
