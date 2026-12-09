/**
 * Offline gating for the composer: typing always stays open (the draft is
 * saved on the device), but nothing that needs the server can start.
 */
export type ConnectionGateInput = {
  isOnline: boolean;
  /** Whether sending is otherwise allowed (not finished, not streaming). */
  canSend: boolean;
  /** Whether Repeat / Skip / End are otherwise enabled. */
  actionsEnabled: boolean;
};

export type ConnectionGate = {
  canSend: boolean;
  actionsEnabled: boolean;
  /** Why sending is held, to show in the composer hint. */
  blockReason: "offline" | null;
};

export function gateForConnection({
  isOnline,
  canSend,
  actionsEnabled,
}: ConnectionGateInput): ConnectionGate {
  if (isOnline) return { canSend, actionsEnabled, blockReason: null };
  return { canSend: false, actionsEnabled: false, blockReason: "offline" };
}

/**
 * How long a reply may stay silent (no token, no heartbeat; the server
 * pings every 15 s) before the chat stops showing "typing…" and offers
 * Resume instead.
 */
export const REPLY_STALL_TIMEOUT_MS = 75_000;

/** Polls (every `intervalMs`) that fit in the stall timeout. */
export function replyWaitAttempts(
  intervalMs: number,
  timeoutMs = REPLY_STALL_TIMEOUT_MS,
): number {
  return Math.max(1, Math.ceil(timeoutMs / intervalMs));
}

type Timers = {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

/**
 * Calls `onStall` once when `touch` has not been called for `timeoutMs`
 * since `start`. `stop` disarms it.
 */
export function createStallWatchdog({
  onStall,
  timeoutMs = REPLY_STALL_TIMEOUT_MS,
  timers = {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (handle) =>
      globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  },
}: {
  onStall: () => void;
  timeoutMs?: number;
  timers?: Timers;
}) {
  let handle: unknown = null;
  let stalled = false;

  function arm() {
    if (handle !== null) timers.clearTimeout(handle);
    handle = timers.setTimeout(() => {
      handle = null;
      stalled = true;
      onStall();
    }, timeoutMs);
  }

  return {
    start() {
      stalled = false;
      arm();
    },
    /** Something arrived: the countdown starts over. */
    touch() {
      if (handle !== null) arm();
    },
    stop() {
      if (handle !== null) timers.clearTimeout(handle);
      handle = null;
    },
    get stalled() {
      return stalled;
    },
  };
}
