/**
 * Lets one turn through at a time. `tryEnter` is synchronous, so it closes
 * the gate before any await: a double tap, the Start button racing the
 * automatic start, or Send racing Repeat / Skip / End can never send two
 * turns, even before React re-renders with `isStreaming`.
 */
export type TurnGate = {
  /** True when the caller may send; the gate is then closed until `leave`. */
  tryEnter(): boolean;
  leave(): void;
  readonly isBusy: boolean;
};

export function createTurnGate(): TurnGate {
  let busy = false;
  return {
    tryEnter() {
      if (busy) return false;
      busy = true;
      return true;
    },
    leave() {
      busy = false;
    },
    get isBusy() {
      return busy;
    },
  };
}

/** A new id for one logical turn (kept across automatic retries of it). */
export function createTurnId(): string {
  return crypto.randomUUID();
}
