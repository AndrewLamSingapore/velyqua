/** A destructive request must use the identity the owner confirmed, not a later shared session. */
export function deletionAuthorization(expectedOwner: string, session: { user: { id: string }; access_token: string } | null): string {
  if (!expectedOwner || session?.user.id !== expectedOwner || !session.access_token?.trim()) {
    throw new Error('Account changed. Reopen account settings before deleting.');
  }
  return 'Bearer ' + session.access_token;
}

type DeletionOperations = {
  request: () => Promise<{ data: unknown; error: unknown }>;
  removeLocal: () => Promise<void>;
  signOut: () => Promise<{ error: unknown }>;
};

/** Require a confirmed cloud receipt before touching device data.
 * After confirmation, report each local operation independently.
 */
export async function completeAccountDeletion(operations: DeletionOperations) {
  const { data, error } = await operations.request();
  if (error) throw error;
  if (!data || typeof data !== 'object' || !('deleted' in data) || data.deleted !== true) {
    throw new Error('The server did not confirm account deletion.');
  }
  let localDataRemoved = false;
  let signedOut = false;
  try {
    await operations.removeLocal();
    localDataRemoved = true;
  } catch { /* Keep the outcome explicit; the cloud deletion already occurred. */ }
  try {
    const result = await operations.signOut();
    signedOut = !result.error;
  } catch { /* Do not misreport an incomplete local sign-out as success. */ }
  return { localDataRemoved, signedOut };
}
