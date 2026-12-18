/** Serialize device-local storage operations per account. A confirmed deletion
 * closes admission synchronously, drains any already-running operation, and
 * then removes the account's bytes. Failed cleanup stays fenced and is retryable.
 * Scope: this JavaScript process only; not a cross-tab or server-side lock.
 */
export function createAccountStorageFence() {
  const tails = new Map<string, Promise<void>>();
  const closed = new Set<string>();

  function enqueue<T>(accountId: string, task: () => Promise<T>): Promise<T> {
    const result = (tails.get(accountId) ?? Promise.resolve()).then(task);
    const tail = result.then(() => undefined, () => undefined);
    tails.set(accountId, tail);
    void tail.then(() => { if (tails.get(accountId) === tail) tails.delete(accountId); });
    return result;
  }

  function requireAccount(accountId: string) {
    if (!accountId.trim()) throw new Error('A non-empty account id is required.');
  }

  return {
    async run<T>(accountId: string, task: () => Promise<T>): Promise<T> {
      requireAccount(accountId);
      if (closed.has(accountId)) throw new Error('Local account storage is closed for deletion.');
      return enqueue(accountId, async () => {
        if (closed.has(accountId)) throw new Error('Local account storage is closed for deletion.');
        return task();
      });
    },
    async remove<T>(accountId: string, task: () => Promise<T>): Promise<T> {
      requireAccount(accountId);
      closed.add(accountId);
      return enqueue(accountId, task);
    },
  };
}

/** Persistent admission marker adapter. Call only after confirmed cloud deletion.
 * Storage failures propagate; this is not a cross-process transaction lock.
 */
export function createPersistentDeletionMarker(storage: {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}) {
  function key(accountId: string) {
    if (!accountId.trim()) throw new Error('A non-empty account id is required.');
    return '@velyqua/deletion-fence/v1/' + encodeURIComponent(accountId);
  }
  return {
    async close(accountId: string) { await storage.setItem(key(accountId), 'closed'); },
    async complete(accountId: string) { await storage.setItem(key(accountId), 'cleaned'); },
    async needsCleanup(accountId: string) {
      const value = await storage.getItem(key(accountId));
      if (value === null || value === 'cleaned') return false;
      if (value === 'closed') return true;
      throw new Error('Unrecognized deletion marker; manual recovery review required.');
    },
    async requireOpen(accountId: string) {
      if (await storage.getItem(key(accountId)) !== null) throw new Error('Local account storage is closed for deletion.');
    }
  };
}

/** Shared browser lock namespace for all account storage domains. No silent
 * fallback: callers must explicitly handle browsers without Web Locks.
 */
export function createBrowserAccountCoordinator(locks: {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
} | undefined) {
  return async function coordinate<T>(accountId: string, task: () => Promise<T>): Promise<T> {
    if (!accountId.trim()) throw new Error('A non-empty account id is required.');
    if (!locks) throw new Error('Cross-tab account storage coordination unavailable.');
    return locks.request('velyqua:account-storage:v1:' + encodeURIComponent(accountId), task);
  };
}
