import type { RoadmapState } from "./roadmap-state";

/** How long typing must pause before the roadmap is sent. */
export const ROADMAP_SAVE_DELAY_MS = 800;

export type RoadmapSaveStatus =
  /** Nothing sent yet in this visit. */
  | { kind: "idle" }
  /** Changes wait for the pause in typing. */
  | { kind: "pending" }
  | { kind: "saving" }
  | { kind: "saved" }
  /** The last send failed; the text stays and `retry()` sends it again. */
  | { kind: "error"; error: unknown };

export type RoadmapSaverOptions = {
  save: (state: RoadmapState) => Promise<void>;
  onStatus: (status: RoadmapSaveStatus) => void;
  /** Called after each confirmed save, with the state the server now has. */
  onSaved?: (state: RoadmapState) => void;
  delayMs?: number;
};

export type RoadmapSaver = {
  /** Sends `state` once typing pauses for `delayMs`. */
  queue: (state: RoadmapState) => void;
  /** Sends the latest state now (or `state`, when given). */
  flush: (state?: RoadmapState) => Promise<void>;
  /** Sends the latest state again after a failure. */
  retry: () => Promise<void>;
  /** Stops the timer; a request in flight still completes. */
  dispose: () => void;
};

/**
 * Debounced, ordered saving of one roadmap. At most one request is in
 * flight and only the newest state is sent after it, so a slow response can
 * never overwrite newer text with older text. A failure stops sending until
 * the next edit or `retry()`, keeping the newest state for that send.
 */
export function createRoadmapSaver({
  save,
  onStatus,
  onSaved,
  delayMs = ROADMAP_SAVE_DELAY_MS,
}: RoadmapSaverOptions): RoadmapSaver {
  let latest: RoadmapState | null = null;
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inFlight: Promise<void> | null = null;

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  async function drain(): Promise<void> {
    while (inFlight) await inFlight;
    // A pending timer means the user is still typing: it will drain later.
    if (!dirty || !latest || timer !== null) return;
    inFlight = (async () => {
      while (dirty && latest && timer === null) {
        const state = latest;
        dirty = false;
        onStatus({ kind: "saving" });
        try {
          await save(state);
        } catch (error) {
          dirty = true;
          onStatus({ kind: "error", error });
          return;
        }
        onSaved?.(state);
      }
      onStatus(timer !== null ? { kind: "pending" } : { kind: "saved" });
    })();
    try {
      await inFlight;
    } finally {
      inFlight = null;
    }
  }

  return {
    queue(state) {
      latest = state;
      dirty = true;
      clearTimer();
      onStatus({ kind: "pending" });
      timer = setTimeout(() => {
        timer = null;
        void drain();
      }, delayMs);
    },
    flush(state) {
      if (state) {
        latest = state;
        dirty = true;
      }
      clearTimer();
      return drain();
    },
    retry() {
      clearTimer();
      if (latest) dirty = true;
      return drain();
    },
    dispose() {
      clearTimer();
    },
  };
}
