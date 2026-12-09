import { describe, expect, it } from "vitest";

import {
  LAYOUT_DEBUG_STORAGE_KEY,
  readLayoutDebugFlag,
} from "./layout-debug-overlay";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("readLayoutDebugFlag", () => {
  it("is off by default", () => {
    expect(readLayoutDebugFlag("", memoryStorage())).toBe(false);
    expect(readLayoutDebugFlag("?sessionId=ses-1", memoryStorage())).toBe(
      false,
    );
  });

  it("turns on with ?debug=layout and remembers it", () => {
    const storage = memoryStorage();
    expect(readLayoutDebugFlag("?sessionId=a&debug=layout", storage)).toBe(
      true,
    );
    expect(storage.data.get(LAYOUT_DEBUG_STORAGE_KEY)).toBe("1");
    expect(readLayoutDebugFlag("", storage)).toBe(true);
  });

  it("turns off with ?debug=off", () => {
    const storage = memoryStorage({ [LAYOUT_DEBUG_STORAGE_KEY]: "1" });
    expect(readLayoutDebugFlag("?debug=off", storage)).toBe(false);
    expect(readLayoutDebugFlag("", storage)).toBe(false);
  });

  it("still works from the query when storage is blocked", () => {
    const blocked = {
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
    expect(readLayoutDebugFlag("?debug=layout", blocked)).toBe(true);
    expect(readLayoutDebugFlag("", blocked)).toBe(false);
  });
});
