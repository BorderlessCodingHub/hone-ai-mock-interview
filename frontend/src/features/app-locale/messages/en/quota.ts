/**
 * English copy for the `quota` namespace (session quota notices). Numbers
 * always come from the API, never hardcoded (SCQ-DEC-11). See ../../README.md.
 */
type QuotaKind = "practice" | "study";

const NOUN: Record<QuotaKind, { one: string; many: string }> = {
  practice: { one: "practice session", many: "practice sessions" },
  study: { one: "study session", many: "study sessions" },
};

const exhaustedTitle = (kind: QuotaKind, limit: number): string =>
  limit === 1
    ? `You've used your ${NOUN[kind].one}`
    : `You've used all ${limit} ${NOUN[kind].many}`;

export const quota = {
  /** "2 of 3 sessions left" */
  remaining: (remaining: number, limit: number) =>
    `${remaining} of ${limit} ${limit === 1 ? "session" : "sessions"} left`,
  lastOne: "Last session for now",
  /** "You've used all 3 practice sessions" */
  exhaustedTitle,
  nextIn: "Next one in",
  /** Shown for the instant between the countdown ending and the refetch. */
  freeingUp: "Freeing up a session…",
  /** The window length is env-configured and not in the API, so no "4 hours". */
  rolling:
    "Sessions free up one at a time, counted from when each one started.",
  resumeIsFree: (kind: QuotaKind): string =>
    kind === "practice"
      ? "Continuing an interview you've started is free."
      : "Continuing a review you've started is free.",
  continueLabel: (kind: QuotaKind): string =>
    kind === "practice" ? "Continue your interview" : "Continue your review",
  /** Shorter label for the sticky study bar, where the row is narrow. */
  continueShortLabel: (kind: QuotaKind): string =>
    kind === "practice" ? "Continue interview" : "Continue review",
  /** Live-region text: announced once per state change, never per tick. */
  announceExhausted: (kind: QuotaKind, limit: number) =>
    `${exhaustedTitle(kind, limit)}. Start is unavailable until one frees up.`,
  announceAvailableAgain: (kind: QuotaKind): string =>
    `A ${NOUN[kind].one} is available again.`,
  /** Countdown pieces: "1h 20m", "32m", "9m 05s", "45s". */
  countdown: {
    hoursMinutes: (hours: number, minutes: number) => `${hours}h ${minutes}m`,
    minutes: (minutes: number) => `${minutes}m`,
    minutesSeconds: (minutes: number, seconds: string) =>
      `${minutes}m ${seconds}s`,
    seconds: (seconds: number) => `${seconds}s`,
  },
};

export type QuotaMessages = typeof quota;
