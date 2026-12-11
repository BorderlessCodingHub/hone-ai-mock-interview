/** Any chat message with a speaker (interview or study session). */
type ChatMessage = { role: string };

type CurrentQuestionInput<M extends ChatMessage> = {
  /** Messages already persisted on the server, oldest first. */
  messages: readonly M[];
  isCompleted: boolean;
  isStreaming: boolean;
  /** True while the candidate's answer is sent but not yet persisted. */
  hasPendingHuman: boolean;
};

/**
 * The question being answered: the latest AI message, but only once it has
 * fully arrived and is still unanswered. Hidden while a reply streams (the
 * previous question was just answered) and once the session is over.
 */
export function getCurrentQuestion<M extends ChatMessage>({
  messages,
  isCompleted,
  isStreaming,
  hasPendingHuman,
}: CurrentQuestionInput<M>): M | null {
  if (isCompleted || isStreaming || hasPendingHuman) return null;
  const last = messages.at(-1);
  return last?.role === "ai" ? last : null;
}

/**
 * The transcript without the pinned question: while the card shows it, a
 * bubble right below would only repeat it. Once answered it is no longer
 * current, so it is back in the transcript as a past question.
 */
export function withoutCurrentQuestion<M extends { id: string }>(
  messages: readonly M[],
  currentQuestion: { id: string } | null,
): M[] {
  if (!currentQuestion) return [...messages];
  return messages.filter((message) => message.id !== currentQuestion.id);
}
