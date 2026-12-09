import type {
  InterviewAction,
  InterviewMessageKind,
  SessionMessage,
} from "@/types/interview";

type KindedMessage = Pick<SessionMessage, "role" | "kind">;

/**
 * What a message was. Only candidate messages carry a kind; AI messages and
 * messages saved before the field existed read as a plain `answer`.
 */
export function getMessageKind(message: KindedMessage): InterviewMessageKind {
  if (message.role !== "human") return "answer";
  return message.kind ?? "answer";
}

/**
 * The interview action a candidate message stands for (repeat / skip /
 * end), or null for an answer. Its content is a marker for the model: it is
 * rendered from the kind, never shown as is.
 */
export function getMessageAction(
  message: KindedMessage,
): InterviewAction | null {
  const kind = getMessageKind(message);
  return kind === "answer" ? null : kind;
}

/** How many questions the candidate skipped. */
export function countSkippedQuestions(
  messages: readonly KindedMessage[],
): number {
  return messages.filter((m) => getMessageKind(m) === "skip")
    .length;
}

type ActionAvailabilityInput = {
  /** The interview is over (finished, ended or at its turn limit). */
  isCompleted: boolean;
  /** The interviewer is replying (or a turn is on its way). */
  isStreaming: boolean;
  /** A voice recording / transcript still waits for the candidate. */
  isVoicePending: boolean;
  /** An interviewer question is on screen to act on. */
  hasQuestion: boolean;
};

export type ActionAvailability = {
  /** Whether the action row is shown at all. */
  isVisible: boolean;
  /** Whether Repeat / Skip / End can be used right now. */
  isEnabled: boolean;
};

/**
 * The actions row stays in place for the whole interview (no layout jump
 * while the AI replies) and goes away once the interview is over. It is
 * usable only with a question on screen, the interviewer silent and no
 * voice answer waiting for a decision.
 */
export function getActionAvailability({
  isCompleted,
  isStreaming,
  isVoicePending,
  hasQuestion,
}: ActionAvailabilityInput): ActionAvailability {
  if (isCompleted) return { isVisible: false, isEnabled: false };
  return {
    isVisible: true,
    isEnabled: hasQuestion && !isStreaming && !isVoicePending,
  };
}

/**
 * Whether an action asks first. Ending always does (it cannot be undone);
 * skipping does when there is an unsent draft, which the skip discards
 * (it answers the question being skipped, not the next one). Repeat keeps
 * the draft and never asks.
 */
export function needsConfirmation(
  action: InterviewAction,
  draft: string,
): boolean {
  if (action === "end") return true;
  if (action === "skip") return draft.trim() !== "";
  return false;
}

/**
 * One candidate turn: an answer (`{ content }`) or an interview action
 * (`{ action }`: repeat the question, skip it, or end the interview).
 */
export type InterviewTurnInput =
  | { content: string; action?: undefined }
  | { action: InterviewAction; content?: undefined };

/**
 * The stream request body. An answer keeps the original shape (no
 * `action`, which defaults to answer); an action sends no content. The
 * turn id makes a resend of the same turn safe: the server replays a reply
 * it already gave instead of answering twice.
 */
export function buildStreamTurnBody(
  turn: InterviewTurnInput,
  interviewLocale: "en" | "pt",
  turnId?: string,
) {
  const body = turn.action
    ? { action: turn.action, interviewLocale }
    : { content: turn.content, interviewLocale };
  return turnId ? { ...body, turnId } : body;
}
