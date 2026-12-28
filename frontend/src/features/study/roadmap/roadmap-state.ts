/**
 * The study roadmap of one topic: which of the five steps are done and the
 * user's notes. Kept per browser in localStorage; any storage problem
 * (private mode, quota, blocked storage, a corrupt value) falls back to an
 * empty roadmap instead of breaking the page.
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

/** Long enough for a few sentences; keeps one item from filling the quota. */
export const MAX_NOTE_LENGTH = 2_000;

export type RoadmapState = {
  done: Record<RoadmapStep, boolean>;
  notes: Record<RoadmapNoteField, string>;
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
  const { done, notes } = data as { done?: unknown; notes?: unknown };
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
  return state;
}

type RoadmapStorage = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): RoadmapStorage | null {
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

/** The roadmap page of one study topic. */
export function studyRoadmapHref(itemId: string): string {
  return `/study/topic/${encodeURIComponent(itemId)}`;
}
