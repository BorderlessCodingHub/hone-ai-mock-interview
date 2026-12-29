/**
 * The study roadmap of one topic: which of the five steps are done and the
 * user's notes. Saved to the account (see roadmap-sync.ts) and also kept per
 * browser in localStorage as an offline copy; any storage problem (private
 * mode, quota, blocked storage, a corrupt value) falls back to an empty
 * roadmap instead of breaking the page.
 */

export const ROADMAP_STEPS = [
  "watch",
  "understand",
  "notes",
  "alone",
  "practice",
] as const;

export type RoadmapStep = (typeof ROADMAP_STEPS)[number];

export const ROADMAP_NOTE_FIELDS = [
  "definition",
  "example",
  "tradeOff",
] as const;

export type RoadmapNoteField = (typeof ROADMAP_NOTE_FIELDS)[number];

/** "Build your answer": the four parts of the user's own argument. */
export const ARGUMENT_FIELDS = [
  "direct",
  "evidence",
  "tradeOff",
  "whenNot",
] as const;

export type ArgumentField = (typeof ARGUMENT_FIELDS)[number];

/** Long enough for a few sentences; keeps one item from filling the quota. */
export const MAX_NOTE_LENGTH = 2_000;

export type RoadmapState = {
  done: Record<RoadmapStep, boolean>;
  notes: Record<RoadmapNoteField, string>;
  argument: Record<ArgumentField, string>;
};

export function emptyRoadmapState(): RoadmapState {
  return {
    done: {
      watch: false,
      understand: false,
      notes: false,
      alone: false,
      practice: false,
    },
    notes: { definition: "", example: "", tradeOff: "" },
    argument: { direct: "", evidence: "", tradeOff: "", whenNot: "" },
  };
}

export function roadmapStorageKey(itemId: string): string {
  return `hone:study-roadmap:${itemId}`;
}

/** Steps done, out of five. */
export function countDoneSteps(state: RoadmapState): number {
  return ROADMAP_STEPS.filter((step) => state.done[step]).length;
}

export function toggleStep(
  state: RoadmapState,
  step: RoadmapStep,
  done: boolean = !state.done[step],
): RoadmapState {
  return { ...state, done: { ...state.done, [step]: done } };
}

export function setNote(
  state: RoadmapState,
  field: RoadmapNoteField,
  value: string,
): RoadmapState {
  return {
    ...state,
    notes: { ...state.notes, [field]: value.slice(0, MAX_NOTE_LENGTH) },
  };
}

export function setArgumentField(
  state: RoadmapState,
  field: ArgumentField,
  value: string,
): RoadmapState {
  return {
    ...state,
    argument: { ...state.argument, [field]: value.slice(0, MAX_NOTE_LENGTH) },
  };
}

/** How many of the four argument parts have text. */
export function countArgumentFields(state: Pick<RoadmapState, "argument">): number {
  return ARGUMENT_FIELDS.filter((field) => state.argument[field].trim() !== "")
    .length;
}

/** Reads a stored value, keeping only the fields it understands. */
export function parseRoadmapState(raw: string | null): RoadmapState {
  const state = emptyRoadmapState();
  if (!raw) return state;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return state;
  }
  if (!data || typeof data !== "object") return state;
  const { done, notes, argument } = data as {
    done?: unknown;
    notes?: unknown;
    argument?: unknown;
  };
  if (done && typeof done === "object") {
    for (const step of ROADMAP_STEPS) {
      state.done[step] = (done as Record<string, unknown>)[step] === true;
    }
  }
  if (notes && typeof notes === "object") {
    for (const field of ROADMAP_NOTE_FIELDS) {
      const value = (notes as Record<string, unknown>)[field];
      if (typeof value === "string") {
        state.notes[field] = value.slice(0, MAX_NOTE_LENGTH);
      }
    }
  }
  if (argument && typeof argument === "object") {
    for (const field of ARGUMENT_FIELDS) {
      const value = (argument as Record<string, unknown>)[field];
      if (typeof value === "string") {
        state.argument[field] = value.slice(0, MAX_NOTE_LENGTH);
      }
    }
  }
  return state;
}

type RoadmapStorage = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadRoadmapState(
  itemId: string,
  storage: RoadmapStorage | null = defaultStorage(),
): RoadmapState {
  try {
    return parseRoadmapState(
      storage?.getItem(roadmapStorageKey(itemId)) ?? null,
    );
  } catch {
    return emptyRoadmapState();
  }
}

/** Saves the roadmap; false when the browser refused (quota, blocked). */
export function saveRoadmapState(
  itemId: string,
  state: RoadmapState,
  storage: RoadmapStorage | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(roadmapStorageKey(itemId), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** True when nothing is checked and every note and argument part is blank. */
export function isRoadmapEmpty(state: RoadmapState): boolean {
  return (
    countDoneSteps(state) === 0 &&
    ROADMAP_NOTE_FIELDS.every((field) => state.notes[field].trim() === "") &&
    countArgumentFields(state) === 0
  );
}

/** A roadmap from the API, keeping only the fields it understands. */
export function fromServerRoadmap(
  roadmap:
    | { done?: unknown; notes?: unknown; argument?: unknown }
    | null
    | undefined,
): RoadmapState | null {
  return roadmap ? parseRoadmapState(JSON.stringify(roadmap)) : null;
}

export function roadmapPendingKey(itemId: string): string {
  return `hone:study-roadmap-pending:${itemId}`;
}

/**
 * Marks the local copy as not yet on the server (or confirmed, with false),
 * so edits made offline or just before leaving are uploaded on the next
 * visit instead of being replaced by the older server copy.
 */
export function setRoadmapPending(
  itemId: string,
  pending: boolean,
  storage:
    | (RoadmapStorage & Pick<Storage, "removeItem">)
    | null = defaultStorage(),
): void {
  try {
    if (pending) storage?.setItem(roadmapPendingKey(itemId), "1");
    else storage?.removeItem(roadmapPendingKey(itemId));
  } catch {
    // The flag is a best effort; the server copy still wins without it.
  }
}

export function isRoadmapPending(
  itemId: string,
  storage: RoadmapStorage | null = defaultStorage(),
): boolean {
  try {
    return storage?.getItem(roadmapPendingKey(itemId)) === "1";
  } catch {
    return false;
  }
}

export type InitialRoadmap = {
  state: RoadmapState;
  /** The local copy must be uploaded (first visit since sync, or offline edits). */
  upload: boolean;
};

/**
 * Which copy the page starts from. The server copy wins, unless the local
 * one has edits the server never confirmed. A local copy with content and
 * nothing on the server is uploaded once (roadmaps from before sync).
 * Without a server answer (offline), the local copy is used as is.
 */
export function resolveInitialRoadmap(params: {
  server: RoadmapState | null | undefined;
  local: RoadmapState;
  localPending: boolean;
}): InitialRoadmap {
  const { server, local, localPending } = params;
  if (server === undefined) return { state: local, upload: false };
  if (localPending && !isRoadmapEmpty(local)) {
    return { state: local, upload: true };
  }
  if (server) return { state: server, upload: false };
  if (!isRoadmapEmpty(local)) return { state: local, upload: true };
  return { state: emptyRoadmapState(), upload: false };
}

export type AnalyticsNoteField = "definition" | "example" | "trade_off";

const ANALYTICS_FIELD: Record<RoadmapNoteField, AnalyticsNoteField> = {
  definition: "definition",
  example: "example",
  tradeOff: "trade_off",
};

/**
 * The notes a save wrote, for analytics: fields that changed and are not
 * blank, each once, and whether the item had no note before this save.
 */
export function savedNoteEvents(
  previous: RoadmapState,
  next: RoadmapState,
): { field: AnalyticsNoteField; is_first_note_for_item: boolean }[] {
  const hadNotes = ROADMAP_NOTE_FIELDS.some(
    (field) => previous.notes[field].trim() !== "",
  );
  return ROADMAP_NOTE_FIELDS.filter(
    (field) =>
      next.notes[field].trim() !== "" &&
      next.notes[field] !== previous.notes[field],
  ).map((field) => ({
    field: ANALYTICS_FIELD[field],
    is_first_note_for_item: !hadNotes,
  }));
}

/**
 * The argument parts a save filled, for analytics: a count when the
 * argument changed and has text, null otherwise (nothing to report).
 */
export function savedArgumentFields(
  previous: RoadmapState,
  next: RoadmapState,
): number | null {
  const changed = ARGUMENT_FIELDS.some(
    (field) => previous.argument[field] !== next.argument[field],
  );
  const filled = countArgumentFields(next);
  return changed && filled > 0 ? filled : null;
}

/** The roadmap page of one study topic. */
export function studyRoadmapHref(itemId: string): string {
  return `/study/topic/${encodeURIComponent(itemId)}`;
}
