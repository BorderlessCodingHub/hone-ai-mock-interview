import { beforeEach, describe, expect, it } from "vitest";

import {
  buildDraftKey,
  clearAllDrafts,
  createDraftController,
  DRAFT_TTL_MS,
  MAX_DRAFT_LENGTH,
  MAX_STORED_DRAFTS,
  parseStoredDraft,
  pruneDrafts,
  readDraft,
  resolveStoredDraft,
  writeDraft,
  type DraftStorage,
} from "./draft-storage";

class MemoryStorage implements DraftStorage {
  map = new Map<string, string>();
  failWrites = 0;
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.failWrites > 0) {
      this.failWrites -= 1;
      throw new DOMException("quota", "QuotaExceededError");
    }
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

function fakeTimers() {
  let nextId = 1;
  const tasks = new Map<number, { fn: () => void; at: number }>();
  let clock = 0;
  return {
    timers: {
      setTimeout: (fn: () => void, ms: number) => {
        const id = nextId++;
        tasks.set(id, { fn, at: clock + ms });
        return id;
      },
      clearTimeout: (handle: unknown) => {
        tasks.delete(handle as number);
      },
    },
    advance(ms: number) {
      clock += ms;
      for (const [id, task] of [...tasks]) {
        if (task.at <= clock) {
          tasks.delete(id);
          task.fn();
        }
      }
    },
  };
}

const KEY = buildDraftKey({ scope: "interview", userId: "u1", sessionId: "s1" });
const NOW = 1_800_000_000_000;

describe("buildDraftKey", () => {
  it("namespaces by version, scope, user and session", () => {
    expect(KEY).toBe("hone:draft:v1:interview:u1:s1");
    expect(
      buildDraftKey({ scope: "review", userId: "u1", sessionId: "s1" }),
    ).toBe("hone:draft:v1:review:u1:s1");
  });

  it("keeps ids with separators apart", () => {
    expect(
      buildDraftKey({ scope: "interview", userId: "a:b", sessionId: "c" }),
    ).not.toBe(
      buildDraftKey({ scope: "interview", userId: "a", sessionId: "b:c" }),
    );
  });
});

describe("parseStoredDraft", () => {
  it("tolerates corrupted or foreign JSON", () => {
    expect(parseStoredDraft(null)).toBeNull();
    expect(parseStoredDraft("{not json")).toBeNull();
    expect(parseStoredDraft("42")).toBeNull();
    expect(parseStoredDraft('{"v":2,"text":"x","updatedAt":1}')).toBeNull();
    expect(parseStoredDraft('{"v":1,"text":5,"updatedAt":1}')).toBeNull();
    expect(parseStoredDraft('{"v":1,"text":"x"}')).toBeNull();
  });

  it("reads a valid entry", () => {
    expect(
      parseStoredDraft('{"v":1,"text":"hi","updatedAt":3,"turnId":"t"}'),
    ).toEqual({ text: "hi", updatedAt: 3, turnId: "t" });
  });
});

describe("readDraft / writeDraft", () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it("round-trips code fences and whitespace exactly", () => {
    const text = "Answer:\n\n```ts\nfunction f() {\n\treturn `x`;\n}\n```\n  trailing  ";
    writeDraft(storage, KEY, { text, updatedAt: NOW });
    expect(readDraft(storage, KEY, NOW)?.text).toBe(text);
  });

  it("removes corrupted entries on read", () => {
    storage.setItem(KEY, "{broken");
    expect(readDraft(storage, KEY, NOW)).toBeNull();
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("drops drafts past the TTL", () => {
    writeDraft(storage, KEY, { text: "old", updatedAt: NOW - DRAFT_TTL_MS - 1 });
    expect(readDraft(storage, KEY, NOW)).toBeNull();
    expect(storage.map.size).toBe(0);
  });

  it("removes the entry when the text is blank", () => {
    writeDraft(storage, KEY, { text: "x", updatedAt: NOW });
    writeDraft(storage, KEY, { text: "  \n", updatedAt: NOW });
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("does not save text over the size guard", () => {
    writeDraft(storage, KEY, { text: "kept", updatedAt: NOW });
    const ok = writeDraft(storage, KEY, {
      text: "x".repeat(MAX_DRAFT_LENGTH + 1),
      updatedAt: NOW,
    });
    expect(ok).toBe(false);
    expect(readDraft(storage, KEY, NOW)?.text).toBe("kept");
  });

  it("retries once after a quota error, then gives up quietly", () => {
    storage.failWrites = 1;
    expect(writeDraft(storage, KEY, { text: "a", updatedAt: NOW })).toBe(true);
    storage.failWrites = 2;
    expect(writeDraft(storage, KEY, { text: "b", updatedAt: NOW })).toBe(false);
  });

  it("survives a storage that throws on every call", () => {
    const broken: DraftStorage = {
      get length(): number {
        throw new Error("blocked");
      },
      key: () => {
        throw new Error("blocked");
      },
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
    expect(readDraft(broken, KEY, NOW)).toBeNull();
    expect(writeDraft(broken, KEY, { text: "a", updatedAt: NOW })).toBe(false);
    expect(() => pruneDrafts(broken, NOW)).not.toThrow();
    expect(() => clearAllDrafts(broken)).not.toThrow();
  });
});

describe("pruneDrafts", () => {
  it("removes expired, corrupted and old-version drafts and keeps others", () => {
    const storage = new MemoryStorage();
    storage.setItem("other:key", "keep me");
    writeDraft(storage, KEY, { text: "fresh", updatedAt: NOW });
    writeDraft(storage, "hone:draft:v1:interview:u1:s2", {
      text: "stale",
      updatedAt: NOW - DRAFT_TTL_MS - 1,
    });
    storage.setItem("hone:draft:v1:interview:u1:s3", "{bad");
    storage.setItem("hone:draft:v0:interview:u1:s4", '{"text":"x"}');

    expect(pruneDrafts(storage, NOW)).toBe(3);
    expect([...storage.map.keys()].sort()).toEqual([KEY, "other:key"].sort());
  });

  it("keeps only the most recent drafts", () => {
    const storage = new MemoryStorage();
    for (let i = 0; i < MAX_STORED_DRAFTS + 3; i++) {
      writeDraft(storage, `hone:draft:v1:interview:u1:s${i}`, {
        text: `d${i}`,
        updatedAt: NOW - i * 1000,
      });
    }
    pruneDrafts(storage, NOW);
    expect(storage.map.size).toBe(MAX_STORED_DRAFTS);
    expect(storage.getItem("hone:draft:v1:interview:u1:s0")).not.toBeNull();
    expect(
      storage.getItem(`hone:draft:v1:interview:u1:s${MAX_STORED_DRAFTS + 2}`),
    ).toBeNull();
  });
});

describe("clearAllDrafts", () => {
  it("removes every draft and nothing else", () => {
    const storage = new MemoryStorage();
    storage.setItem("hone_user", "{}");
    writeDraft(storage, KEY, { text: "a", updatedAt: NOW });
    writeDraft(storage, "hone:draft:v1:review:u2:x", { text: "b", updatedAt: NOW });
    clearAllDrafts(storage);
    expect([...storage.map.keys()]).toEqual(["hone_user"]);
  });
});

describe("resolveStoredDraft", () => {
  const plain = { text: "a", updatedAt: NOW };
  const sent = { ...plain, turnId: "t1" };

  it("restores a draft that was never sent", () => {
    expect(
      resolveStoredDraft(plain, { humanSaved: false, replySaved: false }),
    ).toBe("restore");
  });

  it("restores a sent draft the server never got", () => {
    expect(
      resolveStoredDraft(sent, { humanSaved: false, replySaved: false }),
    ).toBe("restore");
  });

  it("keeps a sent draft whose answer waits for its reply", () => {
    expect(
      resolveStoredDraft(sent, { humanSaved: true, replySaved: false }),
    ).toBe("keep");
  });

  it("discards a sent draft once its reply is saved", () => {
    expect(
      resolveStoredDraft(sent, { humanSaved: true, replySaved: true }),
    ).toBe("discard");
  });
});

describe("createDraftController", () => {
  function setup() {
    const storage = new MemoryStorage();
    const clock = fakeTimers();
    const controller = createDraftController({
      storage,
      key: KEY,
      now: () => NOW,
      delayMs: 300,
      timers: clock.timers,
    });
    return { storage, clock, controller };
  }

  it("does not write before hydrate (the empty composer on mount)", () => {
    const { storage, clock, controller } = setup();
    writeDraft(storage, KEY, { text: "saved", updatedAt: NOW });
    controller.change("");
    clock.advance(1000);
    expect(controller.hydrate()).toBe("saved");
  });

  it("debounces saves while typing", () => {
    const { storage, clock, controller } = setup();
    controller.hydrate();
    controller.change("a");
    clock.advance(200);
    controller.change("ab");
    clock.advance(200);
    expect(storage.getItem(KEY)).toBeNull();
    clock.advance(100);
    expect(readDraft(storage, KEY, NOW)?.text).toBe("ab");
  });

  it("flushes a pending save immediately", () => {
    const { storage, controller } = setup();
    controller.hydrate();
    controller.change("typed");
    controller.flush();
    expect(readDraft(storage, KEY, NOW)?.text).toBe("typed");
  });

  it("clearing the composer by hand removes the draft", () => {
    const { storage, clock, controller } = setup();
    controller.hydrate();
    controller.change("x");
    clock.advance(300);
    controller.change("");
    clock.advance(300);
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("keeps a sent answer while the composer is empty", () => {
    const { storage, clock, controller } = setup();
    controller.hydrate();
    controller.change("my answer");
    controller.markSending("my answer", "t1");
    controller.change("");
    clock.advance(1000);
    controller.flush();
    expect(readDraft(storage, KEY, NOW)).toEqual({
      text: "my answer",
      updatedAt: NOW,
      turnId: "t1",
    });
  });

  it("clears only when that turn is confirmed", () => {
    const { storage, controller } = setup();
    controller.hydrate();
    controller.markSending("my answer", "t1");
    controller.confirm("other-turn");
    expect(storage.getItem(KEY)).not.toBeNull();
    controller.confirm("t1");
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("a refused send goes back to a plain draft", () => {
    const { storage, clock, controller } = setup();
    controller.hydrate();
    controller.markSending("my answer", "t1");
    controller.release();
    controller.change("my answer");
    clock.advance(300);
    expect(readDraft(storage, KEY, NOW)?.turnId).toBeUndefined();
    controller.confirm("t1");
    expect(storage.getItem(KEY)).not.toBeNull();
  });

  it("new typing replaces a sent text and survives its late confirm", () => {
    const { storage, clock, controller } = setup();
    controller.hydrate();
    controller.markSending("first", "t1");
    controller.change("second");
    clock.advance(300);
    controller.confirm("t1");
    expect(readDraft(storage, KEY, NOW)?.text).toBe("second");
  });

  it("hydrate keeps an answer waiting for its reply until confirmed", () => {
    const { storage, controller } = setup();
    writeDraft(storage, KEY, { text: "sent", updatedAt: NOW, turnId: "t1" });
    expect(controller.hydrate(() => "keep")).toBeNull();
    expect(controller.sendingTurnId).toBe("t1");
    controller.change("");
    controller.flush();
    expect(storage.getItem(KEY)).not.toBeNull();
    controller.confirm("t1");
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("hydrate discards a confirmed draft", () => {
    const { storage, controller } = setup();
    writeDraft(storage, KEY, { text: "sent", updatedAt: NOW, turnId: "t1" });
    expect(controller.hydrate(() => "discard")).toBeNull();
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("discard drops everything, including a pending save", () => {
    const { storage, clock, controller } = setup();
    controller.hydrate();
    controller.change("x");
    controller.discard();
    clock.advance(1000);
    controller.flush();
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("works without storage", () => {
    const controller = createDraftController({ storage: null, key: KEY });
    expect(controller.hydrate()).toBeNull();
    expect(() => {
      controller.change("x");
      controller.flush();
      controller.markSending("x", "t");
      controller.confirm("t");
      controller.discard();
    }).not.toThrow();
  });
});
