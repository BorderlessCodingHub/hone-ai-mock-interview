import { gateForConnection } from "../../interview/lib/connection-status";
import { getActionAvailability } from "../../interview/lib/interview-actions";

type ReviewActionsInput = {
  /** A question streams in, or a turn is on its way. */
  isStreaming: boolean;
  /** The answers are being evaluated (the session is ending). */
  isEvaluating: boolean;
  /** Leaving for the report or the study hub. */
  isRedirecting: boolean;
  /** "Connection lost" is shown: Resume comes first. */
  isConnectionLost: boolean;
  /** A voice recording / transcript still waits for a decision. */
  isVoicePending: boolean;
  /** A study question is on screen to act on. */
  hasQuestion: boolean;
  isOnline: boolean;
};

/**
 * Whether Repeat / Skip topic / End session can be used in a review
 * session: the interview's rules (a question on screen, nothing streaming,
 * no voice answer waiting, online), plus never while the answers are being
 * evaluated or a lost reply waits for Resume.
 */
export function areReviewActionsEnabled({
  isStreaming,
  isEvaluating,
  isRedirecting,
  isConnectionLost,
  isVoicePending,
  hasQuestion,
  isOnline,
}: ReviewActionsInput): boolean {
  const availability = getActionAvailability({
    isCompleted: isRedirecting,
    isStreaming: isStreaming || isEvaluating || isConnectionLost,
    isVoicePending,
    hasQuestion,
  });
  return gateForConnection({
    isOnline,
    canSend: true,
    actionsEnabled: availability.isEnabled,
  }).actionsEnabled;
}
