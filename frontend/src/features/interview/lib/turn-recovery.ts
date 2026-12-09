import type { SessionMessage } from "../../../types/interview";
import type { InterviewTurnInput } from "./interview-actions";

type RecoveryInput = {
  /** Messages saved on the server, oldest first. */
  messages: readonly SessionMessage[];
  isFinished: boolean;
  /** A turn is being sent / streamed from this tab right now. */
  isBusy: boolean;
};

export type UnansweredTurn = {
  /** The candidate message still waiting for the interviewer. */
  message: SessionMessage;
  /** The same turn again (same id): safe to resend, never answered twice. */
  resend: { turn: InterviewTurnInput; turnId: string } | null;
};

/**
 * The candidate's last turn when the server has no reply to it yet: the
 * reply is still being written (the page was reloaded mid-reply), or the
 * run that took it failed. Null while this tab is busy with a turn.
 *
 * With a turn id the same turn can be sent again: the server replays the
 * reply if it is done, answers 409 while it is still being written, or
 * writes it now if that run failed. Older messages (no turn id) cannot be
 * resent safely; the actions row stays usable instead (Repeat asks again).
 */
export function getUnansweredTurn({
  messages,
  isFinished,
  isBusy,
}: RecoveryInput): UnansweredTurn | null {
  if (isFinished || isBusy) return null;
  const last = messages.at(-1);
  if (!last || last.role !== "human") return null;

  if (!last.turnId) return { message: last, resend: null };

  const kind = last.kind ?? "answer";
  const turn: InterviewTurnInput =
    kind === "answer" ? { content: last.content } : { action: kind };
  return { message: last, resend: { turn, turnId: last.turnId } };
}
