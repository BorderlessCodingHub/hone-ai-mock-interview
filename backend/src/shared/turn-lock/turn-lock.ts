import { TurnInProgressError } from "../errors/http-errors";

/** A held turn lock. `release` is safe to call more than once. */
export type TurnLockHandle = {
  release(): Promise<void>;
};

/**
 * Serializes the turns of one session: while one request answers a turn,
 * any other request for the same session is refused instead of racing it
 * (double tap, a second tab, a resend while the first reply still streams).
 */
export interface ITurnLock {
  /** Resolves to null when another request holds the lock. */
  acquire(key: string): Promise<TurnLockHandle | null>;
}

export const turnLockKeys = {
  interview: (sessionId: string) => `interview:turn:${sessionId}`,
  reviewSession: (sessionId: string) => `review-session:turn:${sessionId}`,
} as const;

/** Acquires the lock or throws TurnInProgressError (409 turn_in_progress). */
export async function acquireTurnLockOrThrow(
  turnLock: ITurnLock,
  key: string,
  message?: string,
): Promise<TurnLockHandle> {
  const handle = await turnLock.acquire(key);
  if (!handle) {
    throw new TurnInProgressError(message);
  }
  return handle;
}
