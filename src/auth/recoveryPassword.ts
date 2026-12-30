type RecoverySession = { user: { id: string }; access_token: string };
type VerifyOwner = (token: string) => Promise<string | null>;

/** Bind the mutation to the verified recovery credential, not mutable SDK Auth state.
 * A request already issued may finish for its original owner after the view retires.
 */
export async function recoverOwnerPassword(options: {
  session: RecoverySession;
  password: string;
  active: () => boolean;
  verifyOwner: VerifyOwner;
  url: string;
  publishableKey: string;
  transport?: (url: string, init: RequestInit) => Promise<Response>;
}): Promise<boolean> {
  const { session, password, active, verifyOwner, url, publishableKey, transport = fetch } = options;
  const owner = session.user.id;
  const token = session.access_token;
  if (!owner || !token?.trim() || !active()) throw new Error('Recovery session changed. Open a new secure link.');
  if (await verifyOwner(token) !== owner || !active()) throw new Error('Recovery session changed. Open a new secure link.');
  const response = await transport(url.replace(/\/+$/, '') + '/auth/v1/user', {
    method: 'PUT',
    headers: { apikey: publishableKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });
  if (!response.ok) throw new Error('Password update could not be confirmed. Request a new secure link.');
  const receipt: unknown = await response.json().catch(() => null);
  if (!receipt || typeof receipt !== 'object' || !('id' in receipt) || receipt.id !== owner) {
    throw new Error('Password update receipt could not be verified. Request a new secure link.');
  }
  return active();
}
