"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { getErrorMessage } from "@/components/app/app-error-state";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { trackEvent } from "@/lib/analytics";
import { streamInterviewTurn } from "@/lib/api/interview-stream";
import { queryKeys } from "@/lib/query/keys";
import type { SessionSummary } from "@/types/interview";

import {
  isAlreadyFinishedError,
  planNewInterview,
  runOpenInterviewChoice,
  type OpenInterview,
  type OpenInterviewChoice,
} from "./lib/open-interview";
import { createTurnId } from "./lib/turn-gate";
import type { OpenInterviewDialogProps } from "./open-interview-dialog";

type StartNew = () => void | Promise<void>;

type UseConfirmNewInterviewOptions = {
  /** The user's interviews, newest first (the practice list). */
  sessions: readonly SessionSummary[];
  /** Go to an unfinished interview ("Continue that interview"). */
  onContinue: (sessionId: string) => void;
};

/**
 * Guards every "start a new interview" action. With nothing in progress it
 * starts right away; otherwise it opens `OpenInterviewDialog`, which lets the
 * user continue the open interview, finish it (the composer's End action,
 * which also queues its feedback) and then start, or start anyway.
 *
 * Render `<OpenInterviewDialog {...dialogProps} />` next to the start button
 * and call `confirmNewInterview(start)` where it used to call `start()`.
 */
export function useConfirmNewInterview({
  sessions,
  onContinue,
}: UseConfirmNewInterviewOptions) {
  const { fetchWithAuth } = useAuth();
  const { locale: interviewLocale } = useInterviewLocale();
  const { t } = useAppLocale();
  const queryClient = useQueryClient();

  const [pending, setPending] = useState<{
    open: OpenInterview;
    start: StartNew;
  } | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function confirmNewInterview(start: StartNew) {
    const plan = planNewInterview(sessions);
    if (plan.kind === "start") {
      void start();
      return;
    }
    setError(null);
    setPending({ open: plan.open, start });
  }

  /** Ends the interview the way the composer's End action does. */
  async function finishInterview(sessionId: string) {
    try {
      await fetchWithAuth((token) =>
        streamInterviewTurn(sessionId, { action: "end" }, interviewLocale, token, {
          // A resend of the same id never ends it twice.
          turnId: createTurnId(),
          onToken: () => {},
          onMeta: (meta) => {
            if (meta.isFinished) {
              trackEvent({
                name: "interview_completed",
                properties: { turns: meta.maxTurns },
              });
            }
          },
        }),
      );
    } catch (err) {
      // Already over (it ended elsewhere): nothing left to finish.
      if (!isAlreadyFinishedError(err)) throw err;
    } finally {
      // Ended or not, the list may be stale (it may have ended elsewhere).
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessions });
    }
  }

  async function choose(choice: OpenInterviewChoice) {
    if (!pending || isFinishing) return;
    const { open, start } = pending;

    if (choice === "finish") {
      setIsFinishing(true);
      setError(null);
    }
    try {
      await runOpenInterviewChoice(choice, open.session.id, {
        close: () => setPending(null),
        continueInterview: onContinue,
        finishInterview,
        startNew: start,
      });
    } catch (err) {
      setError(getErrorMessage(err, t.practice.openInterview.finishFailed));
    } finally {
      setIsFinishing(false);
    }
  }

  const dialogProps: OpenInterviewDialogProps = {
    openInterview: pending?.open ?? null,
    isFinishing,
    error,
    onChoose: (choice) => void choose(choice),
    onClose: () => {
      // Ending is already on its way; closing now would leave it half done.
      if (!isFinishing) setPending(null);
    },
  };

  return { confirmNewInterview, dialogProps };
}
