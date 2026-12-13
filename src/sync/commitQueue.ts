/** One queue per mounted owner. Keep network waits outside this queue. */
export function createCommitQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    run<T>(task: () => Promise<T> | T): Promise<T> {
      const result = tail.then(task);
      // A failed write must not poison subsequent operations.
      tail = result.then(() => undefined, () => undefined);
      return result;
    }
  };
}

/** A fresh committed object, even with the same wall-clock timestamp, is a new version. */
export function changedSince<T extends object>(startedWith: T, current: T): boolean {
  return startedWith !== current;
}
