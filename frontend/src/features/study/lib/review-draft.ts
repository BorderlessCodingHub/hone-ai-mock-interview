import type { ReviewSessionTurn } from "../../../types/review-sessions";
import type { ReviewDisplayMessage } from "./review-display-messages";

/**
 * Whether the review session already holds this answer (study turns have
 * no turn id, so the saved answers are compared by text).
 */
export function isAnswerSaved(
  items: readonly { turns: readonly ReviewSessionTurn[] }[],
  answer: string,
): boolean {
  const text = answer.trim();
  if (!text) return false;
  return items.some((item) => item.turns.some((t) => t.answer.trim() === text));
}

/**
 * Takes an answer the server never kept out of the chat: the candidate's
 * last bubble with that text, and the interviewer message after it when it
 * only replays the question asked before it (a resume after a drop).
 */
export function dropUnsentAnswer(
  messages: readonly ReviewDisplayMessage[],
  answer: string,
): ReviewDisplayMessage[] {
  const text = answer.trim();
  let index = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.kind === "human" && m.content.trim() === text) {
      index = i;
      break;
    }
  }
  if (index === -1) return [...messages];

  const next = messages[index + 1];
  let previousAi: ReviewDisplayMessage | undefined;
  for (let i = index - 1; i >= 0; i--) {
    if (messages[i].kind === "ai") {
      previousAi = messages[i];
      break;
    }
  }
  const isReplay =
    next?.kind === "ai" &&
    previousAi?.kind === "ai" &&
    next.content === previousAi.content;

  return messages.filter(
    (m, i) => i !== index && !(isReplay && i === index + 1),
  );
}
