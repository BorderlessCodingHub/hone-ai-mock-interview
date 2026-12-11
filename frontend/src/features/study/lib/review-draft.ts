import type { ReviewSessionTurn } from "../../../types/review-sessions";
import type { ReviewDisplayMessage } from "./review-display-messages";

/**
 * Whether the review session already holds a draft that was being sent:
 * the turn with its turn id. Turns saved without one (sent before study
 * turns carried ids) are matched by text instead, so an answer sent then
 * is not put back in the composer.
 */
export function isDraftTurnSaved(
  items: readonly { turns: readonly ReviewSessionTurn[] }[],
  draft: { turnId: string; text: string },
): boolean {
  const text = draft.text.trim();
  return items.some((item) =>
    item.turns.some((turn) =>
      turn.turnId
        ? turn.turnId === draft.turnId
        : text !== "" &&
          (turn.kind ?? "answer") === "answer" &&
          turn.answer.trim() === text,
    ),
  );
}

/**
 * Takes a turn the server never kept out of the chat: the candidate's
 * message (answer or action note) sent with that turn id.
 */
export function dropTurnMessage(
  messages: readonly ReviewDisplayMessage[],
  turnId: string,
): ReviewDisplayMessage[] {
  return messages.filter(
    (message) => !(message.kind === "human" && message.turnId === turnId),
  );
}
