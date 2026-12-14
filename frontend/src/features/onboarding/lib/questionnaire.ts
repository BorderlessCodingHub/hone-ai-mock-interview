import type { InterviewLevel } from "@/types/interview";

/**
 * First-run questionnaire: the questions, their answers and what Hone does
 * with them. Pure, so the flow and its storage can be unit tested; the copy
 * for every id lives in `messages/{en,pt}/onboarding.ts` (`quiz`).
 */

export const ROLE_OPTIONS = [
  "frontend",
  "backend",
  "fullstack",
  "mobile",
  "data",
  "devops",
  "other",
] as const;
export const SENIORITY_OPTIONS = ["junior", "mid", "senior", "staff"] as const;
export const STACK_OPTIONS = [
  "react",
  "angular",
  "vue",
  "node",
  "typescript",
  "java",
  "python",
  "go",
  "dotnet",
  "php",
  "ruby",
  "kotlin",
  "swift",
  "flutter",
  "sql",
  "aws",
] as const;
export const GOAL_OPTIONS = [
  "firstJob",
  "switchCompany",
  "promotion",
  "abroad",
  "sharpen",
] as const;
export const TIMING_OPTIONS = ["week", "month", "quarter", "none"] as const;
export const LANGUAGE_OPTIONS = ["pt", "en"] as const;
export const CONFIDENCE_OPTIONS = ["low", "medium", "high"] as const;

export type Role = (typeof ROLE_OPTIONS)[number];
export type Seniority = (typeof SENIORITY_OPTIONS)[number];
export type Stack = (typeof STACK_OPTIONS)[number];
export type Goal = (typeof GOAL_OPTIONS)[number];
export type Timing = (typeof TIMING_OPTIONS)[number];
export type InterviewLanguage = (typeof LANGUAGE_OPTIONS)[number];
export type Confidence = (typeof CONFIDENCE_OPTIONS)[number];

export type QuestionnaireAnswers = {
  role?: Role;
  seniority?: Seniority;
  stack?: Stack[];
  goal?: Goal;
  timing?: Timing;
  language?: InterviewLanguage;
  confidence?: Confidence;
};

/** One screen each, in order. `language` also asks for the confidence. */
export const QUESTION_STEPS = [
  "role",
  "seniority",
  "stack",
  "goal",
  "timing",
  "language",
] as const;
export type QuestionStep = (typeof QUESTION_STEPS)[number];

/** Whether the step has an answer, so its Continue button can go on. */
export function isStepAnswered(
  step: QuestionStep,
  answers: QuestionnaireAnswers,
): boolean {
  switch (step) {
    case "stack":
      return (answers.stack?.length ?? 0) > 0;
    case "language":
      return Boolean(answers.language && answers.confidence);
    default:
      return answers[step] !== undefined;
  }
}

/** Adds or removes a stack chip, keeping the canonical option order. */
export function toggleStack(
  current: Stack[] | undefined,
  item: Stack,
): Stack[] {
  const selected = new Set(current ?? []);
  if (selected.has(item)) selected.delete(item);
  else selected.add(item);
  return STACK_OPTIONS.filter((option) => selected.has(option));
}

/** Clears one step's answer (the step's Skip button). */
export function clearStep(
  answers: QuestionnaireAnswers,
  step: QuestionStep,
): QuestionnaireAnswers {
  const next = { ...answers };
  if (step === "language") {
    delete next.language;
    delete next.confidence;
  } else {
    delete next[step];
  }
  return next;
}

/** The practice level a seniority maps to on the new-session screen. */
export function levelForSeniority(seniority: Seniority): InterviewLevel {
  switch (seniority) {
    case "junior":
      return "entry";
    case "mid":
      return "mid";
    default:
      return "senior";
  }
}

/** Suggested practice rhythm, from how soon the interview is. */
export type Rhythm = "daily" | "threePerWeek" | "twoPerWeek" | "weekly";

export function rhythmForTiming(timing: Timing | undefined): Rhythm {
  switch (timing) {
    case "week":
      return "daily";
    case "month":
      return "threePerWeek";
    case "quarter":
      return "twoPerWeek";
    default:
      return "weekly";
  }
}

export type Plan = {
  role?: Role;
  seniority?: Seniority;
  level?: InterviewLevel;
  stack: Stack[];
  goal?: Goal;
  rhythm: Rhythm;
  language?: InterviewLanguage;
  /** Start with shorter sessions to build fluency first. */
  warmUp: boolean;
};

/** The "Your plan" summary: what the answers change in Hone. */
export function buildPlan(answers: QuestionnaireAnswers): Plan {
  return {
    role: answers.role,
    seniority: answers.seniority,
    level: answers.seniority ? levelForSeniority(answers.seniority) : undefined,
    stack: answers.stack ?? [],
    goal: answers.goal,
    rhythm: rhythmForTiming(answers.timing),
    language: answers.language,
    warmUp: answers.confidence === "low",
  };
}

// ---------------------------------------------------------------------------
// Persistence (localStorage, one record per user). The backend has no field
// for these answers yet; see the onboarding notes in the PR.

export const STORAGE_PREFIX = "hone-onboarding-v1";

export type QuestionnaireRecord = {
  status: "completed" | "skipped";
  answers: QuestionnaireAnswers;
  /** ISO timestamp. */
  updatedAt: string;
};

export type KeyValueStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

export function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}:${userId}`;
}

function pick<T extends string>(
  options: readonly T[],
  value: unknown,
): T | undefined {
  return options.includes(value as T) ? (value as T) : undefined;
}

/** Keeps only known answers, so an old or edited record can't break the UI. */
export function sanitizeAnswers(value: unknown): QuestionnaireAnswers {
  if (value === null || typeof value !== "object") return {};
  const raw = value as Record<string, unknown>;
  const answers: QuestionnaireAnswers = {};
  const role = pick(ROLE_OPTIONS, raw.role);
  if (role) answers.role = role;
  const seniority = pick(SENIORITY_OPTIONS, raw.seniority);
  if (seniority) answers.seniority = seniority;
  if (Array.isArray(raw.stack)) {
    const stack = STACK_OPTIONS.filter((option) =>
      (raw.stack as unknown[]).includes(option),
    );
    if (stack.length > 0) answers.stack = stack;
  }
  const goal = pick(GOAL_OPTIONS, raw.goal);
  if (goal) answers.goal = goal;
  const timing = pick(TIMING_OPTIONS, raw.timing);
  if (timing) answers.timing = timing;
  const language = pick(LANGUAGE_OPTIONS, raw.language);
  if (language) answers.language = language;
  const confidence = pick(CONFIDENCE_OPTIONS, raw.confidence);
  if (confidence) answers.confidence = confidence;
  return answers;
}

export function parseRecord(raw: string | null): QuestionnaireRecord | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (value.status !== "completed" && value.status !== "skipped") {
      return null;
    }
    return {
      status: value.status,
      answers: sanitizeAnswers(value.answers),
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    };
  } catch {
    return null;
  }
}

export function readRecord(
  storage: KeyValueStorage,
  userId: string,
): QuestionnaireRecord | null {
  try {
    return parseRecord(storage.getItem(storageKey(userId)));
  } catch {
    return null;
  }
}

/** Saves the record; false when storage is full or blocked. */
export function writeRecord(
  storage: KeyValueStorage,
  userId: string,
  record: QuestionnaireRecord,
): boolean {
  try {
    storage.setItem(storageKey(userId), JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function clearRecord(storage: KeyValueStorage, userId: string): void {
  try {
    storage.removeItem(storageKey(userId));
  } catch {
    // Nothing to clear when storage is blocked.
  }
}

// ---------------------------------------------------------------------------
// The first-run flow: "How it works" stories, the questions, then the plan.

/** Who opened the flow, which decides its screens. */
export type FlowEntry =
  /** First visit: stories, questions and plan. */
  | "firstRun"
  /** "Redo my answers" (Profile): questions and plan. */
  | "redo"
  /** "Replay how it works" (Profile): only the stories. */
  | "stories";

export type FlowScreen =
  | { kind: "stories" }
  | { kind: "question"; step: QuestionStep }
  | { kind: "plan" };

export function flowScreens(entry: FlowEntry): FlowScreen[] {
  const questions: FlowScreen[] = QUESTION_STEPS.map((step) => ({
    kind: "question",
    step,
  }));
  switch (entry) {
    case "firstRun":
      return [{ kind: "stories" }, ...questions, { kind: "plan" }];
    case "redo":
      return [...questions, { kind: "plan" }];
    case "stories":
      return [{ kind: "stories" }];
  }
}

/**
 * Whether the dashboard opens the flow on its own: only for someone who has
 * not finished the dashboard tour yet (a new account) and has no saved
 * answers on this device.
 */
export function shouldAutoOpen(
  tourPending: boolean,
  record: QuestionnaireRecord | null,
): boolean {
  return tourPending && record === null;
}
