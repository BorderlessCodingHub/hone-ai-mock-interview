import { getCurrentQuestion } from "@/features/interview/lib/current-question";

import type { ReviewDisplayMessage } from "./review-display-messages";

type ReviewAiMessage = Extract<ReviewDisplayMessage, { kind: "ai" }>;

type ReviewCurrentQuestionInput = {
  /** The chat as shown (topic dividers included), oldest first. */
  messages: readonly ReviewDisplayMessage[];
  isStreaming: boolean;
  /** The last answer is in: the session is being evaluated. */
  isEvaluating: boolean;
};

/**
 * The study question being answered: the interviewer's last message once
 * it has fully arrived, while no answer follows it (topic dividers are
 * skipped). Hidden while a reply streams and during the evaluation.
 */
export function getReviewCurrentQuestion({
  messages,
  isStreaming,
  isEvaluating,
}: ReviewCurrentQuestionInput): ReviewAiMessage | null {
  const chat = messages.flatMap((message) =>
    message.kind === "topic" ? [] : [{ role: message.kind, message }],
  );
  const current = getCurrentQuestion({
    messages: chat,
    isCompleted: isEvaluating,
    isStreaming,
    // The answer joins the chat as soon as it is sent.
    hasPendingHuman: false,
  });
  if (!current || current.message.kind !== "ai") return null;
  return current.message.streaming ? null : current.message;
}
