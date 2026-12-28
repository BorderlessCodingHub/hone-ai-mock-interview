import { describe, expect, it } from "vitest";

import {
  emptyRoadmapState,
  fromServerRoadmap,
  isRoadmapEmpty,
  isRoadmapPending,
  resolveInitialRoadmap,
  roadmapPendingKey,
  savedNoteEvents,
  setNote,
  setRoadmapPending,
  toggleStep,
} from "./roadmap-state";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const local = setNote(emptyRoadmapState(), "definition", "Local note");
const server = toggleStep(
  setNote(emptyRoadmapState(), "example", "Server note"),
  "watch",
);

describe("isRoadmapEmpty", () => {
  it("is true for a new roadmap and for blank notes", () => {
    expect(isRoadmapEmpty(emptyRoadmapState())).toBe(true);
    expect(isRoadmapEmpty(setNote(emptyRoadmapState(), "example", "   "))).toBe(
      true,
    );
  });

  it("is false with a step done or a note written", () => {
    expect(isRoadmapEmpty(toggleStep(emptyRoadmapState(), "alone"))).toBe(
      false,
    );
    expect(isRoadmapEmpty(local)).toBe(false);
  });
});

describe("fromServerRoadmap", () => {
  it("keeps the known fields and drops the rest", () => {
    expect(
      fromServerRoadmap({
        done: { ...server.done, extra: true },
        notes: { ...server.notes },
        updatedAt: "2026-12-28T12:00:00Z",
      } as never),
    ).toEqual(server);
  });

  it("is null when the server has nothing", () => {
    expect(fromServerRoadmap(null)).toBeNull();
  });
});

describe("resolveInitialRoadmap", () => {
  it("prefers the server copy", () => {
    expect(
      resolveInitialRoadmap({ server, local, localPending: false }),
    ).toEqual({ state: server, upload: false });
  });

  it("uploads the local copy once when the server has none", () => {
    expect(
      resolveInitialRoadmap({ server: null, local, localPending: false }),
    ).toEqual({ state: local, upload: true });
  });

  it("starts empty with nothing anywhere", () => {
    expect(
      resolveInitialRoadmap({
        server: null,
        local: emptyRoadmapState(),
        localPending: false,
      }),
    ).toEqual({ state: emptyRoadmapState(), upload: false });
  });

  it("uploads local edits the server never confirmed", () => {
    expect(
      resolveInitialRoadmap({ server, local, localPending: true }),
    ).toEqual({ state: local, upload: true });
  });

  it("uses the local copy without uploading when the server is unreachable", () => {
    expect(
      resolveInitialRoadmap({ server: undefined, local, localPending: true }),
    ).toEqual({ state: local, upload: false });
  });
});

describe("pending flag", () => {
  it("is set, read and cleared per item", () => {
    const storage = memoryStorage();
    setRoadmapPending("rv-1", true, storage);
    expect(storage.data.get(roadmapPendingKey("rv-1"))).toBe("1");
    expect(isRoadmapPending("rv-1", storage)).toBe(true);
    expect(isRoadmapPending("rv-2", storage)).toBe(false);
    setRoadmapPending("rv-1", false, storage);
    expect(isRoadmapPending("rv-1", storage)).toBe(false);
  });

  it("ignores a storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => setRoadmapPending("rv-1", true, broken)).not.toThrow();
    expect(isRoadmapPending("rv-1", broken)).toBe(false);
  });
});

describe("savedNoteEvents", () => {
  it("reports each changed, non-blank field once, flagging the first note", () => {
    const next = setNote(
      setNote(emptyRoadmapState(), "definition", "One"),
      "tradeOff",
      "Two",
    );
    expect(savedNoteEvents(emptyRoadmapState(), next)).toEqual([
      { field: "definition", is_first_note_for_item: true },
      { field: "trade_off", is_first_note_for_item: true },
    ]);
  });

  it("ignores unchanged and cleared fields and step toggles", () => {
    const previous = setNote(local, "example", "Old");
    const next = toggleStep(setNote(previous, "example", ""), "watch");
    expect(savedNoteEvents(previous, next)).toEqual([]);
  });

  it("is not the first note when the item already had one", () => {
    expect(
      savedNoteEvents(local, setNote(local, "example", "New example")),
    ).toEqual([{ field: "example", is_first_note_for_item: false }]);
  });
});
