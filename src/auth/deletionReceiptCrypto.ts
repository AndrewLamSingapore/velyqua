/** Verify a detached ES256 signature over the exact UTF-8 receipt bytes.
 * The public key must come from trusted application configuration.
 * WebCrypto availability is mandatory; no insecure fallback is permitted.
 */
export async function verifyDeletionReceiptBytes(
  payload: Uint8Array,
  signature: Uint8Array,
  trustedPublicKey: CryptoKey,
  subtle: SubtleCrypto,
): Promise<unknown> {
  if (trustedPublicKey.type !== 'public' || trustedPublicKey.algorithm.name !== 'ECDSA' ||
      (trustedPublicKey.algorithm as EcKeyAlgorithm).namedCurve !== 'P-256' || signature.byteLength !== 64) {
    throw new Error('Invalid deletion receipt verification parameters.');
  }
  const bytes = new Uint8Array(payload);
  const proof = new Uint8Array(signature);
  if (!await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, trustedPublicKey, proof, bytes)) {
    throw new Error('Invalid deletion receipt signature.');
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
