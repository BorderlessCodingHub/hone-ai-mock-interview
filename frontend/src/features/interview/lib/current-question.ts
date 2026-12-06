import type { SessionMessage } from "@/types/interview";

type CurrentQuestionInput = {
  /** Messages already persisted on the server, oldest first. */
  messages: readonly SessionMessage[];
  isCompleted: boolean;
  isStreaming: boolean;
  /** True while the candidate's answer is sent but not yet persisted. */
  hasPendingHuman: boolean;
};

/**
 * The question being answered: the latest AI message, but only once it has
 * fully arrived and is still unanswered. Hidden while a reply streams (the
 * previous question was just answered) and once the interview is over.
 */
export function getCurrentQuestion({
  messages,
  isCompleted,
  isStreaming,
  hasPendingHuman,
}: CurrentQuestionInput): SessionMessage | null {
  if (isCompleted || isStreaming || hasPendingHuman) return null;
  const last = messages.at(-1);
  return last?.role === "ai" ? last : null;
}
