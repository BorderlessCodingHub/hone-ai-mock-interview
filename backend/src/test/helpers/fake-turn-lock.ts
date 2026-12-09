import type { ITurnLock, TurnLockHandle } from "@/shared/turn-lock/turn-lock";

/**
 * In-memory ITurnLock: one holder per key, like the Redis lock. Records
 * acquire / release calls so tests can assert the lock lifecycle.
 */
export class FakeTurnLock implements ITurnLock {
  readonly held = new Set<string>();
  readonly acquired: string[] = [];
  readonly released: string[] = [];

  async acquire(key: string): Promise<TurnLockHandle | null> {
    if (this.held.has(key)) {
      return null;
    }
    this.held.add(key);
    this.acquired.push(key);

    let done = false;
    return {
      release: async () => {
        if (done) return;
        done = true;
        this.held.delete(key);
        this.released.push(key);
      },
    };
  }
}
