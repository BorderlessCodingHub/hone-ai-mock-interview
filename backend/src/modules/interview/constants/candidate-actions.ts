/**
 * What a candidate turn represents. `answer` is a normal reply; the others are
 * explicit actions taken from the interview UI. Mirrors the Prisma
 * `MessageKind` enum.
 */
export const CANDIDATE_ACTIONS = ["answer", "repeat", "skip", "end"] as const;

export type CandidateAction = (typeof CANDIDATE_ACTIONS)[number];

export type NonAnswerCandidateAction = Exclude<CandidateAction, "answer">;

/**
 * Canonical content stored for (and sent to the model as) the candidate
 * message of a non-answer action. Language-neutral on purpose: the UI renders
 * these from the message `kind`, and prompts explain what each marker means.
 */
export const CANDIDATE_ACTION_MARKERS: Record<
  NonAnswerCandidateAction,
  string
> = {
  repeat: "[repeat]",
  skip: "[skip]",
  end: "[end]",
};

/** Repeat does not consume a turn; answer and skip do; end finishes the session. */
export function countsAsTurn(action: CandidateAction): boolean {
  return action === "answer" || action === "skip";
}

/**
 * Prompt rule shared by every prompt that reads the interview history, so the
 * model never mistakes an action marker for a candidate answer.
 */
export const CANDIDATE_ACTION_MARKERS_RULE = `Candidate messages that are exactly one of these markers are UI actions, not answers:
- \`${CANDIDATE_ACTION_MARKERS.repeat}\`: the candidate asked the interviewer to repeat the current question.
- \`${CANDIDATE_ACTION_MARKERS.skip}\`: the candidate skipped the question. It was NOT ANSWERED — do not treat it as a wrong, incomplete, or shallow answer and do not give credit for it.
- \`${CANDIDATE_ACTION_MARKERS.end}\`: the candidate ended the interview early.`;

/** Number of interview questions the candidate responded to (answered or skipped). */
export function respondedQuestionCount(turnCount: number): number {
  // The first stored turn is the automatic "ready" message, not a question.
  return Math.max(0, turnCount - 1);
}

/**
 * Interview questions the candidate answered and skipped, counted from the
 * stored messages. The first candidate message is the automatic "ready"
 * message, not an answer; repeat and end are actions, not responses.
 */
export function countQuestionResponses(
  messages: readonly { role: "human" | "ai"; kind?: CandidateAction | null }[],
): { answered: number; skipped: number } {
  let answers = 0;
  let skipped = 0;
  for (const message of messages) {
    if (message.role !== "human") continue;
    const kind = message.kind ?? "answer";
    if (kind === "answer") answers += 1;
    if (kind === "skip") skipped += 1;
  }
  return { answered: Math.max(0, answers - 1), skipped };
}

export function describeEndedEarly(
  turnCount: number,
  maxTurns: number,
): string {
  const responded = respondedQuestionCount(turnCount);
  // Stored maxTurns includes +1 for the automatic "ready" message.
  const planned = Math.max(1, maxTurns - 1);
  return `The candidate ended the interview after ${responded} of ${planned} planned questions (answered or skipped). Questions that were never asked are not a weakness.`;
}

export type TranscriptMessage = {
  role: "human" | "ai";
  kind?: CandidateAction | null;
  content: string;
};

const TRANSCRIPT_ACTION_LINES: Record<NonAnswerCandidateAction, string> = {
  repeat: `${CANDIDATE_ACTION_MARKERS.repeat} (candidate asked to repeat the question — not an answer)`,
  skip: `${CANDIDATE_ACTION_MARKERS.skip} (candidate skipped this question — NOT ANSWERED)`,
  end: `${CANDIDATE_ACTION_MARKERS.end} (candidate ended the interview early)`,
};

/**
 * Plain-text transcript for the post-session generators (review items, weak
 * answers, topic coverage). Non-answer actions are rendered as explicit
 * markers so they are never evaluated as answers.
 */
export function formatInterviewTranscript(
  messages: TranscriptMessage[],
  session?: { endedEarly: boolean; turnCount: number; maxTurns: number },
): string {
  const lines = messages.map((message) => {
    const kind = message.kind ?? "answer";
    if (message.role === "human" && kind !== "answer") {
      return `human: ${TRANSCRIPT_ACTION_LINES[kind]}`;
    }
    return `${message.role}: ${message.content}`;
  });

  if (session?.endedEarly) {
    lines.push(
      `[note] ${describeEndedEarly(session.turnCount, session.maxTurns)}`,
    );
  }

  return lines.join("\n");
}
