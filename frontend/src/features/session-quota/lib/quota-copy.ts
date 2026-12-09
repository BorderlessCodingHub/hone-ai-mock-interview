/**
 * All session-quota copy in one place. English only (SCQ grill Q12); numbers
 * always come from the API, never hardcoded (SCQ-DEC-11).
 */
export type QuotaKind = "practice" | "study";

const NOUN: Record<QuotaKind, { one: string; many: string }> = {
  practice: { one: "practice session", many: "practice sessions" },
  study: { one: "study session", many: "study sessions" },
};

const sessions = (count: number) => (count === 1 ? "session" : "sessions");

export const quotaCopy = {
  /** "2 of 3 sessions left" */
  remaining(remaining: number, limit: number): string {
    return `${remaining} of ${limit} ${sessions(limit)} left`;
  },

  lastOne: "Last session for now",

  /** "You've used all 3 practice sessions" */
  exhaustedTitle(kind: QuotaKind, limit: number): string {
    return limit === 1
      ? `You've used your ${NOUN[kind].one}`
      : `You've used all ${limit} ${NOUN[kind].many}`;
  },

  nextIn: "Next one in",

  /** Shown for the instant between the countdown ending and the refetch. */
  freeingUp: "Freeing up a session…",

  /** The window length is env-configured and not in the API, so no "4 hours". */
  rolling:
    "Sessions free up one at a time, counted from when each one started.",

  resumeIsFree(kind: QuotaKind): string {
    return kind === "practice"
      ? "Continuing an interview you've started is free."
      : "Continuing a review you've started is free.";
  },

  continueLabel(kind: QuotaKind): string {
    return kind === "practice"
      ? "Continue your interview"
      : "Continue your review";
  },

  /** Shorter label for the sticky study bar, where the row is narrow. */
  continueShortLabel(kind: QuotaKind): string {
    return kind === "practice" ? "Continue interview" : "Continue review";
  },

  /** Live-region text: announced once per state change, never per tick. */
  announceExhausted(kind: QuotaKind, limit: number): string {
    return `${quotaCopy.exhaustedTitle(kind, limit)}. Start is unavailable until one frees up.`;
  },

  announceAvailableAgain(kind: QuotaKind): string {
    return `A ${NOUN[kind].one} is available again.`;
  },
};
