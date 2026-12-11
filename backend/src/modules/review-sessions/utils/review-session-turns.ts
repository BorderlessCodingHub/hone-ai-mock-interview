import type { CandidateAction } from "@/modules/interview/constants/candidate-actions";
import type {
  ReviewSessionItemRecord,
  ReviewSessionTurn,
} from "@/modules/review-sessions/types/review-session-record";

type ItemTurnsState = Pick<ReviewSessionItemRecord, "turns" | "skipped">;

/** Turns saved before actions existed have no kind: they are answers. */
export function turnKind(turn: ReviewSessionTurn): CandidateAction {
  return turn.kind ?? "answer";
}

/** The turns the learner actually answered (no repeat / skip / end). */
export function answeredTurns(turns: ReviewSessionTurn[]): ReviewSessionTurn[] {
  return turns.filter((turn) => turnKind(turn) === "answer");
}

export function answeredTurnCount(turns: ReviewSessionTurn[]): number {
  return answeredTurns(turns).length;
}

/**
 * Answered turns in the shape the question generator and the evaluator
 * read: actions are left out so a marker is never taken for an answer.
 */
export function toPromptTurns(
  turns: ReviewSessionTurn[],
): { question: string; answer: string }[] {
  return answeredTurns(turns).map(({ question, answer }) => ({
    question,
    answer,
  }));
}

/** No more questions for the item: skipped, or every question answered. */
export function isItemFinished(
  item: ItemTurnsState,
  questionCount: number,
): boolean {
  return item.skipped || answeredTurnCount(item.turns) >= questionCount;
}

/**
 * Whether the item is evaluated and applied: it was not skipped and has at
 * least one real answer. Skipped items and items an early end never reached
 * keep no suggestion and are left out of apply.
 */
export function isItemReviewable(item: ItemTurnsState): boolean {
  return !item.skipped && answeredTurnCount(item.turns) > 0;
}
