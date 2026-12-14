import { describe, expect, it } from "vitest";

import {
  buildPlan,
  clearRecord,
  clearStep,
  flowScreens,
  isStepAnswered,
  levelForSeniority,
  parseRecord,
  readRecord,
  rhythmForTiming,
  sanitizeAnswers,
  shouldAutoOpen,
  storageKey,
  toggleStack,
  writeRecord,
  type KeyValueStorage,
  type QuestionnaireRecord,
} from "./questionnaire";

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  failWrites = false;
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new DOMException("quota", "QuotaExceededError");
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

const RECORD: QuestionnaireRecord = {
  status: "completed",
  answers: {
    role: "backend",
    seniority: "mid",
    stack: ["node", "go"],
    goal: "abroad",
    timing: "month",
    language: "en",
    confidence: "low",
  },
  updatedAt: "2026-12-14T12:00:00.000Z",
};

describe("steps", () => {
  it("needs a pick on single-choice steps", () => {
    expect(isStepAnswered("role", {})).toBe(false);
    expect(isStepAnswered("role", { role: "data" })).toBe(true);
  });

  it("needs at least one chip on the stack step", () => {
    expect(isStepAnswered("stack", { stack: [] })).toBe(false);
    expect(isStepAnswered("stack", { stack: ["react"] })).toBe(true);
  });

  it("needs both the language and the confidence", () => {
    expect(isStepAnswered("language", { language: "pt" })).toBe(false);
    expect(
      isStepAnswered("language", { language: "pt", confidence: "high" }),
    ).toBe(true);
  });

  it("toggles stack chips in the canonical order", () => {
    expect(toggleStack(undefined, "go")).toEqual(["go"]);
    expect(toggleStack(["go"], "react")).toEqual(["react", "go"]);
    expect(toggleStack(["react", "go"], "react")).toEqual(["go"]);
  });

  it("clears a skipped step, including the confidence with the language", () => {
    expect(clearStep(RECORD.answers, "role").role).toBeUndefined();
    const cleared = clearStep(RECORD.answers, "language");
    expect(cleared.language).toBeUndefined();
    expect(cleared.confidence).toBeUndefined();
    expect(cleared.goal).toBe("abroad");
  });
});

describe("plan", () => {
  it("maps seniority to the practice level", () => {
    expect(levelForSeniority("junior")).toBe("entry");
    expect(levelForSeniority("mid")).toBe("mid");
    expect(levelForSeniority("senior")).toBe("senior");
    expect(levelForSeniority("staff")).toBe("senior");
  });

  it("paces practice by how soon the interview is", () => {
    expect(rhythmForTiming("week")).toBe("daily");
    expect(rhythmForTiming("month")).toBe("threePerWeek");
    expect(rhythmForTiming("quarter")).toBe("twoPerWeek");
    expect(rhythmForTiming("none")).toBe("weekly");
    expect(rhythmForTiming(undefined)).toBe("weekly");
  });

  it("builds the plan from the answers", () => {
    expect(buildPlan(RECORD.answers)).toEqual({
      role: "backend",
      seniority: "mid",
      level: "mid",
      stack: ["node", "go"],
      goal: "abroad",
      rhythm: "threePerWeek",
      language: "en",
      warmUp: true,
    });
  });

  it("builds a plan when every step was skipped", () => {
    expect(buildPlan({})).toEqual({
      role: undefined,
      seniority: undefined,
      level: undefined,
      stack: [],
      goal: undefined,
      rhythm: "weekly",
      language: undefined,
      warmUp: false,
    });
  });
});

describe("storage", () => {
  it("keys the record per user with the versioned prefix", () => {
    expect(storageKey("user-1")).toBe("hone-onboarding-v1:user-1");
  });

  it("round-trips a record", () => {
    const storage = new MemoryStorage();
    expect(readRecord(storage, "user-1")).toBeNull();
    expect(writeRecord(storage, "user-1", RECORD)).toBe(true);
    expect(readRecord(storage, "user-1")).toEqual(RECORD);
    expect(readRecord(storage, "user-2")).toBeNull();
    clearRecord(storage, "user-1");
    expect(readRecord(storage, "user-1")).toBeNull();
  });

  it("reports a failed write", () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    expect(writeRecord(storage, "user-1", RECORD)).toBe(false);
  });

  it("ignores broken or unknown records", () => {
    expect(parseRecord("{not json")).toBeNull();
    expect(parseRecord(JSON.stringify({ status: "maybe" }))).toBeNull();
    expect(parseRecord(null)).toBeNull();
  });

  it("drops unknown answers", () => {
    expect(
      sanitizeAnswers({
        role: "wizard",
        seniority: "senior",
        stack: ["react", "cobol"],
        language: "fr",
      }),
    ).toEqual({ seniority: "senior", stack: ["react"] });
    expect(sanitizeAnswers("nope")).toEqual({});
  });
});

describe("flow", () => {
  it("shows stories, the six questions and the plan on the first run", () => {
    const screens = flowScreens("firstRun");
    expect(screens[0]).toEqual({ kind: "stories" });
    expect(screens.filter((s) => s.kind === "question")).toHaveLength(6);
    expect(screens.at(-1)).toEqual({ kind: "plan" });
  });

  it("skips the stories when redoing the answers", () => {
    expect(flowScreens("redo")[0]).toEqual({ kind: "question", step: "role" });
  });

  it("only replays the stories from How to use", () => {
    expect(flowScreens("howTo")).toEqual([{ kind: "stories" }]);
  });

  it("opens on its own only for a pending tour without saved answers", () => {
    expect(shouldAutoOpen(true, null)).toBe(true);
    expect(shouldAutoOpen(false, null)).toBe(false);
    expect(shouldAutoOpen(true, RECORD)).toBe(false);
  });
});
