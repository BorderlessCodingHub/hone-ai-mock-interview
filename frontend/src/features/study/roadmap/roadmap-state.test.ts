import { describe, expect, it } from "vitest";

import {
  countDoneSteps,
  emptyRoadmapState,
  loadRoadmapState,
  MAX_NOTE_LENGTH,
  parseRoadmapState,
  roadmapStorageKey,
  saveRoadmapState,
  setNote,
  studyRoadmapHref,
  toggleStep,
} from "./roadmap-state";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

describe("roadmap progress", () => {
  it("starts empty and counts toggled steps", () => {
    let state = emptyRoadmapState();
    expect(countDoneSteps(state)).toBe(0);
    state = toggleStep(state, "watch");
    state = toggleStep(state, "notes", true);
    expect(countDoneSteps(state)).toBe(2);
    state = toggleStep(state, "watch");
    expect(countDoneSteps(state)).toBe(1);
  });

  it("does not mutate the previous state", () => {
    const before = emptyRoadmapState();
    toggleStep(before, "alone");
    setNote(before, "example", "x");
    expect(before).toEqual(emptyRoadmapState());
  });

  it("caps note length", () => {
    const state = setNote(emptyRoadmapState(), "definition", "a".repeat(5000));
    expect(state.notes.definition).toHaveLength(MAX_NOTE_LENGTH);
  });
});

describe("parseRoadmapState", () => {
  it("falls back to empty on missing, corrupt or wrong-shaped values", () => {
    expect(parseRoadmapState(null)).toEqual(emptyRoadmapState());
    expect(parseRoadmapState("{not json")).toEqual(emptyRoadmapState());
    expect(parseRoadmapState("42")).toEqual(emptyRoadmapState());
    expect(parseRoadmapState('"text"')).toEqual(emptyRoadmapState());
  });

  it("keeps known fields and ignores the rest", () => {
    const state = parseRoadmapState(
      JSON.stringify({
        done: { watch: true, notes: "yes", extra: true },
        notes: { definition: "A retry-safe call", example: 3, other: "x" },
      }),
    );
    expect(state.done).toEqual({
      watch: true,
      understand: false,
      notes: false,
      alone: false,
      practice: false,
    });
    expect(state.notes).toEqual({
      definition: "A retry-safe call",
      example: "",
      tradeOff: "",
    });
  });
});

describe("roadmap storage", () => {
  it("saves and loads per item", () => {
    const storage = memoryStorage();
    const state = setNote(
      toggleStep(emptyRoadmapState(), "watch"),
      "tradeOff",
      "More storage",
    );
    expect(saveRoadmapState("item-1", state, storage)).toBe(true);
    expect(storage.data.has(roadmapStorageKey("item-1"))).toBe(true);
    expect(loadRoadmapState("item-1", storage)).toEqual(state);
    expect(loadRoadmapState("item-2", storage)).toEqual(emptyRoadmapState());
  });

  it("reports a refused save and survives a throwing read", () => {
    const full = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    };
    expect(saveRoadmapState("item-1", emptyRoadmapState(), full)).toBe(false);
    expect(saveRoadmapState("item-1", emptyRoadmapState(), null)).toBe(false);
    expect(loadRoadmapState("item-1", full)).toEqual(emptyRoadmapState());
  });
});

describe("studyRoadmapHref", () => {
  it("links to the topic page, encoding the id", () => {
    expect(studyRoadmapHref("rv-1")).toBe("/study/topic/rv-1");
    expect(studyRoadmapHref("a/b")).toBe("/study/topic/a%2Fb");
  });
});
