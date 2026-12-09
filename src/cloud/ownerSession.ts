/** Capture identity and credentials together for a single owner-scoped data operation.
 * The Supabase server still validates the JWT and applies RLS.
 * No token is persisted or logged. Do not use this for auth management.
 */
export type OwnerSessionSnapshot = { user: { id: string }; access_token: string };

export function captureOwnerToken(expectedOwner: string, session: OwnerSessionSnapshot, active: () => boolean): () => Promise<string> {
  const owner = session?.user?.id;
  const token = session?.access_token;
  if (!expectedOwner || owner !== expectedOwner || typeof token !== 'string' || !token.trim() || !active()) {
    throw new Error('Owner session changed or is unavailable.');
  }
  return async () => {
    if (!active()) throw new Error('Owner session is no longer active.');
    return token;
  };
}
