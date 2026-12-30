import { webcrypto } from 'node:crypto';
import { expect, it } from 'vitest';
import { verifyDeletionReceiptBytes } from './deletionReceiptCrypto';

it('verifies real P-256 signatures and rejects altered payloads and unrelated keys', async () => {
  const subtle = webcrypto.subtle as unknown as SubtleCrypto;
  const keys = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const other = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const payload = new TextEncoder().encode(JSON.stringify({ accountId: 'owner-a', deleted: true }));
  const signature = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, payload));
  expect(await verifyDeletionReceiptBytes(payload, signature, keys.publicKey, subtle)).toEqual({ accountId: 'owner-a', deleted: true });
  const altered = new TextEncoder().encode(JSON.stringify({ accountId: 'owner-b', deleted: true }));
  await expect(verifyDeletionReceiptBytes(altered, signature, keys.publicKey, subtle)).rejects.toThrow('Invalid deletion receipt signature');
  await expect(verifyDeletionReceiptBytes(payload, signature, other.publicKey, subtle)).rejects.toThrow('Invalid deletion receipt signature');
});
