"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  AppErrorState,
  getErrorMessage,
} from "@/components/app/app-error-state";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { InterviewChatInput } from "@/features/interview/interview-chat-input";
import { InterviewConnectionLost } from "@/features/interview/interview-connection-lost";
import { InterviewCurrentQuestion } from "@/features/interview/interview-current-question";
import { createStallWatchdog } from "@/features/interview/lib/connection-status";
import { formatTopicAngleLabel } from "@/features/study/lib/format-topic-angle";
import {
  InterviewMessageList,
  type DisplayMessage,
} from "@/features/interview/interview-message-list";
import { useStickToBottom } from "@/features/interview/use-stick-to-bottom";
import { trackEvent } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { reviewSessionsApi } from "@/lib/api/review-sessions";
import {
  streamReviewSessionTurn,
  type ReviewTurnInput,
} from "@/lib/api/review-session-stream";
import { useReviewSession } from "@/lib/query/hooks/use-review-session";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import type {
  ReviewSession,
  ReviewSessionAction,
  ReviewSessionStreamMetaComplete,
  ReviewSessionStreamMetaProgress,
} from "@/types/review-sessions";

import { getComposerStatusCopy } from "@/features/interview/composer-status-copy";
import {
  InterviewActionConfirm,
  type ConfirmableAction,
} from "@/features/interview/interview-action-confirm";
import { InterviewActionsBar } from "@/features/interview/interview-actions-bar";
import { needsConfirmation } from "@/features/interview/lib/interview-actions";
import { classifyTurnError } from "@/features/interview/lib/turn-errors";
import {
  createTurnGate,
  createTurnId,
} from "@/features/interview/lib/turn-gate";
import { withoutCurrentQuestion } from "@/features/interview/lib/current-question";
import { useOnlineStatus } from "@/lib/use-online-status";
import { usePersistedDraft } from "@/features/interview/use-persisted-draft";

import { isLastReviewAnswer } from "./lib/is-last-review-answer";
import { getReviewCurrentQuestion } from "./lib/review-current-question";
import {
  appendAiMessage,
  appendHumanMessage,
  appendTopicDivider,
  toChatDisplayMessage,
  type ReviewDisplayMessage,
} from "./lib/review-display-messages";
import { dropTurnMessage, isDraftTurnSaved } from "./lib/review-draft";
import { clearLastReviewSessionId } from "./lib/review-session-storage";
import {
  RESUME_RETRY_MS,
  isOwnTurnInProgress,
  isTurnSupersededError,
  shouldRetryResume,
} from "./lib/review-turn-recovery";
import { areReviewActionsEnabled } from "./lib/review-actions";
import { ReviewSessionProgress } from "./review-session-progress";
import { ReviewTranscriptMessage } from "./review-transcript-message";

function ReviewTopicDivider({ topic }: { topic: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="h-px flex-1 bg-border-hairline" />
      <span className="text-xs font-medium text-text-base">{topic}</span>
      <div className="h-px flex-1 bg-border-hairline" />
    </div>
  );
}

type ReviewDisplayItem =
  | { type: "topic"; id: string; topic: string }
  | { type: "message"; message: DisplayMessage };

/** The chat with topic dividers; follows the newest message like the plain list. */
function ReviewTopicTranscript({
  items,
  footer = null,
}: {
  items: ReviewDisplayItem[];
  /** After the last message (e.g. "Connection lost"). */
  footer?: React.ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const hasFooter = footer !== null && footer !== false;
  // A new identity whenever a message or the footer comes or goes.
  const content = useMemo(() => ({ items, hasFooter }), [items, hasFooter]);
  useStickToBottom(scrollRef, bottomRef, content);

  return (
    <div
      ref={scrollRef}
      className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-paper-white py-2 sm:space-y-4 sm:rounded-[20px] sm:p-4 sm:shadow-(--shadow-subtle-3) doc-scroll:overflow-visible"
    >
      {items.map((item) => {
        if (item.type === "topic") {
          return <ReviewTopicDivider key={item.id} topic={item.topic} />;
        }

        return (
          <ReviewTranscriptMessage
            key={item.message.id}
            message={item.message}
          />
        );
      })}
      {footer}
      <div ref={bottomRef} aria-hidden />
    </div>
  );
}

function buildDisplayItems(
  messages: ReviewDisplayMessage[],
  isStreaming: boolean,
  streamingContent: string,
): ReviewDisplayItem[] {
  const items: ReviewDisplayItem[] = [];

  for (const message of messages) {
    if (message.kind === "topic") {
      items.push({ type: "topic", id: message.id, topic: message.topic });
      continue;
    }

    items.push({
      type: "message",
      message: toChatDisplayMessage(message),
    });
  }

  if (isStreaming) {
    if (streamingContent) {
      items.push({
        type: "message",
        message: {
          id: "streaming",
          role: "ai",
          content: streamingContent,
          createdAt: new Date().toISOString(),
          streaming: true,
        },
      });
    } else {
      items.push({
        type: "message",
        message: {
          id: "typing",
          role: "ai",
          content: "",
          createdAt: new Date().toISOString(),
          typing: true,
        },
      });
    }
  }

  return items;
}

type ReviewSessionChatProps = {
  sessionId: string;
};

/**
 * How a turn ended:
 * - `done`: the server kept it (or there was nothing to keep);
 * - `rejected`: it never kept it, so an answer goes back into the composer;
 * - `unknown`: the reply could not be recovered ("Connection lost"); Resume
 *   resends the same turn, which settles it.
 */
type ReviewTurnOutcome = "done" | "rejected" | "unknown";

/**
 * One request to the stream, before recovery: `interrupted` (dropped, worth
 * one automatic resend), `lost` (stalled: offer Resume), `busy` (the server
 * is still on this turn) or `superseded` (the server kept this turn and the
 * session moved on).
 */
type ReviewRunResult =
  | ReviewTurnOutcome
  | "interrupted"
  | "lost"
  | "busy"
  | "superseded";

/** A turn shown as "Connection lost", waiting for Resume. */
type LostReviewTurn = {
  turn: ReviewTurnInput;
  /** Resent as is: the server never stores the same turn twice. */
  turnId?: string;
};

/** Starts (or resumes) the session: asks for the pending question. */
const START_TURN: ReviewTurnInput = { action: "answer" };

function isStartTurn(turn: ReviewTurnInput): boolean {
  return turn.action === "answer" && turn.answer === undefined;
}

/** A finished session's results (and transcript) in the study hub. */
function completedSessionHref(sessionId: string) {
  return `/study?sessionId=${sessionId}`;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function ReviewSessionChat({ sessionId }: ReviewSessionChatProps) {
  return <ReviewSessionChatContent key={sessionId} sessionId={sessionId} />;
}

function ReviewSessionChatContent({ sessionId }: ReviewSessionChatProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { getAccessToken, fetchWithAuth } = useAuth();
  const { locale } = useInterviewLocale();
  const { t } = useAppLocale();
  const sessionQuery = useReviewSession(sessionId);
  const session = sessionQuery.data;

  const [messages, setMessages] = useState<ReviewDisplayMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isEditorExpanded, setIsEditorExpanded] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [progressMeta, setProgressMeta] =
    useState<ReviewSessionStreamMetaProgress | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  // A reply that could not be recovered automatically: the chat shows
  // "Connection lost" with Resume instead of an endless "typing…".
  const [lostTurn, setLostTurn] = useState<LostReviewTurn | null>(null);
  // The action on its way (its chip spins) and the one waiting for confirm.
  const [workingAction, setWorkingAction] =
    useState<ReviewSessionAction | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmableAction | null>(
    null,
  );
  const actionCopy = t.review.actions;

  const abortRef = useRef<AbortController | null>(null);
  const unmountedRef = useRef(false);
  // One turn at a time, decided synchronously (see createTurnGate).
  const turnGateRef = useRef(createTurnGate());
  const streamingContentRef = useRef("");
  const lastItemIndexRef = useRef(-1);
  const sessionItemsRef = useRef(session?.items ?? []);
  const autoStartedForSessionRef = useRef<string | null>(null);
  const sendTurnRef = useRef<
    (
      turn: ReviewTurnInput,
      turnId: string | undefined,
    ) => Promise<ReviewTurnOutcome>
  >(async () => "done");
  const resumeLostTurnRef = useRef<() => void>(() => {});
  const statusCopy = getComposerStatusCopy(locale);
  const isOnline = useOnlineStatus();
  const persistedDraft = usePersistedDraft({
    scope: "review",
    sessionId,
    draft,
    setDraft,
  });

  useLayoutEffect(() => {
    sessionItemsRef.current = session?.items ?? [];
  }, [session?.items]);

  // Whether the composer is open for typing.
  const canType =
    session?.status === "in_progress" &&
    !isStreaming &&
    !isEvaluating &&
    !isRedirecting;
  // The missing reply comes first: no question waits for an answer. As in
  // the interview, the field stays editable meanwhile (only Send is held).
  const canSend = canType && lostTurn === null;
  const showWelcome =
    messages.length === 0 &&
    lostTurn === null &&
    !isStreaming &&
    !isEvaluating &&
    session?.status === "in_progress";

  const resolveTopicName = useCallback(
    (meta: ReviewSessionStreamMetaProgress) => {
      const items = sessionItemsRef.current;
      const item =
        items[meta.itemIndex] ??
        items.find((entry) => entry.id === meta.reviewSessionItemId);

      if (!item) {
        return t.review.chat.nextTopic;
      }

      return formatTopicAngleLabel(item.topic, item.angle);
    },
    [t],
  );

  const handleProgressMeta = useCallback(
    (meta: ReviewSessionStreamMetaProgress) => {
      setProgressMeta(meta);

      if (meta.itemIndex !== lastItemIndexRef.current) {
        if (
          lastItemIndexRef.current >= 0 &&
          meta.itemIndex > lastItemIndexRef.current
        ) {
          setMessages((current) =>
            appendTopicDivider(current, resolveTopicName(meta), meta.itemIndex),
          );
        }

        lastItemIndexRef.current = meta.itemIndex;
      }
    },
    [resolveTopicName],
  );

  const seedReportCache = useCallback(
    (meta: ReviewSessionStreamMetaComplete) => {
      queryClient.setQueryData<ReviewSession>(
        queryKeys.reviewSession(sessionId),
        {
          id: sessionId,
          status: meta.status,
          interviewLocale: meta.interviewLocale,
          endedEarly: meta.endedEarly,
          items: meta.report.map((item) => ({
            id: item.reviewSessionItemId,
            reviewItemId: item.reviewItemId,
            topic: item.topic,
            angle: item.angle,
            currentPriority: item.currentPriority,
            suggestedStatus: item.suggestedStatus,
            suggestedPriority: item.suggestedPriority,
            confirmedStatus: null,
            confirmedPriority: null,
            turns: [],
            wentWell: item.wentWell,
            workOn: item.workOn,
            skipped: item.skipped,
            answered: item.answered,
          })),
        },
      );
    },
    [queryClient, sessionId],
  );

  const redirectForSession = useCallback(
    (nextSession: ReviewSession) => {
      // Still in progress: nothing to leave for (redirecting state would
      // lock the chat without going anywhere).
      if (nextSession.status === "in_progress") return;

      setIsRedirecting(true);

      if (nextSession.status === "pending_review") {
        router.replace(`/review-session/${sessionId}/report`);
        return;
      }

      if (nextSession.status === "completed") {
        router.replace(completedSessionHref(sessionId));
      }
    },
    [router, sessionId],
  );

  /**
   * The session ended with nothing to apply (every topic skipped, or ended
   * before any answer): no report to confirm, so its results open in the
   * study hub, where each topic reads "Skipped" / "Not answered".
   */
  const finishWithoutReport = useCallback(() => {
    setIsRedirecting(true);
    clearLastReviewSessionId();
    toast.info(t.review.chat.nothingToApply, {
      id: `review-nothing-to-apply-${sessionId}`,
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.reviewSession(sessionId),
    });
    void queryClient.invalidateQueries({
      queryKey: ["review-sessions", "list"],
    });
    router.replace(completedSessionHref(sessionId));
  }, [queryClient, router, sessionId, t]);

  const handleStreamConflict = useCallback(async () => {
    try {
      const nextSession = await fetchWithAuth((token) =>
        reviewSessionsApi.getById(token, sessionId),
      );
      redirectForSession(nextSession);
    } catch (err) {
      toast.error(getErrorMessage(err, t.review.chat.loadFailed));
    }
  }, [fetchWithAuth, redirectForSession, sessionId, t]);

  useEffect(() => {
    if (!session) {
      return;
    }

    if (session.status === "pending_review") {
      router.replace(`/review-session/${sessionId}/report`);
      return;
    }

    if (session.status === "completed") {
      router.replace(completedSessionHref(sessionId));
    }
  }, [router, session, sessionId]);

  useEffect(() => {
    if (
      sessionQuery.error instanceof ApiError &&
      sessionQuery.error.status === 404
    ) {
      toast.error(t.study.sessionNotFound);
      clearLastReviewSessionId();
      router.replace("/study");
    }
  }, [router, sessionQuery.error, t]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      abortRef.current?.abort();
    };
  }, []);

  /** The reply could not be recovered: say so, and offer Resume. */
  function showConnectionLost(turn: ReviewTurnInput, turnId?: string) {
    setIsEvaluating(false);
    if (!unmountedRef.current) setLostTurn({ turn, turnId });
  }

  /**
   * Sends one turn until its outcome is known. A dropped connection resends
   * it once with the same turn id (the server continues or replays it,
   * never stores it twice); while the server is still on it (409) it is
   * asked again shortly, up to the stall timeout. A reply that cannot be
   * recovered shows "Connection lost" with Resume.
   */
  async function deliverTurn(
    firstTurn: ReviewTurnInput,
    firstTurnId: string | undefined,
    isResend: boolean,
  ): Promise<ReviewTurnOutcome> {
    let turn = firstTurn;
    let turnId = firstTurnId;
    let resend = isResend;
    let retried = false;
    // The server kept the turn and moved on: only the question is missing.
    let kept = false;
    const settle = (outcome: ReviewTurnOutcome) => (kept ? "done" : outcome);
    const startedAt = Date.now();

    while (true) {
      // Left the page meanwhile: nothing to ask for.
      if (unmountedRef.current) return settle("unknown");
      const result = await runTurn(turn, turnId, { isResend: resend });

      if (result === "busy") {
        if (unmountedRef.current || !shouldRetryResume(startedAt, Date.now())) {
          showConnectionLost(turn, turnId);
          return settle("unknown");
        }
        // Keep "typing…" between attempts: the reply is on its way.
        setIsStreaming(true);
        await wait(RESUME_RETRY_MS);
        continue;
      }
      if (result === "superseded") {
        kept = true;
        turn = START_TURN;
        turnId = undefined;
        resend = true;
        continue;
      }
      if (result === "interrupted" && !retried) {
        retried = true;
        resend = true;
        continue;
      }
      if (result === "interrupted" || result === "lost") {
        // A second drop, or a long silence (a second wait would double
        // it): go straight to Resume.
        showConnectionLost(turn, turnId);
        return settle("unknown");
      }
      return settle(result);
    }
  }

  /** What happens to a sent turn once the server's side of it is known. */
  function applyTurnOutcome(
    turn: ReviewTurnInput,
    turnId: string | undefined,
    outcome: ReviewTurnOutcome,
  ) {
    if (!turnId) return;
    if (outcome === "done") {
      persistedDraft.confirm(turnId);
      return;
    }
    if (outcome === "rejected") {
      // Never saved: take it out of the chat, and give an answer back
      // unless a new one was started meanwhile.
      setMessages((current) => dropTurnMessage(current, turnId));
      const content = turn.action === "answer" ? turn.answer : undefined;
      if (content) {
        persistedDraft.release();
        setDraft((prev) => (prev.trim() ? prev : content));
      }
    }
    // "unknown": the chat shows it with "Connection lost"; the saved copy
    // waits for Resume or the next visit, which check it by turn id.
  }

  async function sendTurn(
    turn: ReviewTurnInput,
    turnId: string | undefined,
  ): Promise<ReviewTurnOutcome> {
    const gate = turnGateRef.current;
    if (!gate.tryEnter()) return "rejected";
    // A new turn replaces the "Connection lost" note.
    setLostTurn(null);

    try {
      return await deliverTurn(turn, turnId, false);
    } finally {
      gate.leave();
    }
  }

  /** Resume: the lost turn again, same turn id (continued, never re-run). */
  function resumeLostTurn() {
    const lost = lostTurn;
    if (!lost || !navigator.onLine) return;
    const gate = turnGateRef.current;
    if (!gate.tryEnter()) return;
    setLostTurn(null);

    void (async () => {
      try {
        return await deliverTurn(lost.turn, lost.turnId, true);
      } finally {
        gate.leave();
      }
    })().then((outcome) => applyTurnOutcome(lost.turn, lost.turnId, outcome));
  }

  useEffect(() => {
    resumeLostTurnRef.current = resumeLostTurn;
  });

  // Back on the network or the tab: a lost reply is asked for again.
  useEffect(() => {
    function recheck() {
      if (document.visibilityState !== "visible") return;
      resumeLostTurnRef.current();
    }
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("online", recheck);
    return () => {
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("online", recheck);
    };
  }, []);

  /**
   * One request to the stream. `isResend`: the turn was sent before (a
   * retry or Resume), so it is already in the chat.
   */
  async function runTurn(
    turn: ReviewTurnInput,
    turnId: string | undefined,
    { isResend }: { isResend: boolean },
  ): Promise<ReviewRunResult> {
    const isStart = isStartTurn(turn);
    const answer = turn.action === "answer" ? turn.answer?.trim() : undefined;

    if (!isResend) {
      if (isStart) {
        if (isStreaming || isEvaluating || isRedirecting) return "done";
      } else if (!canSend) {
        return "rejected";
      } else if (turn.action === "answer" && !answer) {
        return "rejected";
      }
    }

    const token = await getAccessToken();
    if (!token) {
      toast.error(t.study.notAuthenticated);
      return "rejected";
    }

    if (!isResend && turn.action !== "answer") {
      // Repeat / Skip / End: a note in the chat, taken back if refused.
      const action = turn.action;
      setMessages((current) =>
        appendHumanMessage(current, "", { turnId, action }),
      );
    } else if (!isResend && answer) {
      setMessages((current) => appendHumanMessage(current, answer, { turnId }));
    }

    const willEvaluate =
      answer !== undefined &&
      progressMeta !== null &&
      isLastReviewAnswer(progressMeta);

    if (willEvaluate) {
      setIsEvaluating(true);
    } else {
      setIsStreaming(true);
    }
    setStreamingContent("");
    streamingContentRef.current = "";
    abortRef.current = new AbortController();
    // No byte (token or heartbeat) for a while: the connection is gone
    // even if the browser has not noticed. Stop waiting and offer Resume.
    const watchdog = createStallWatchdog({
      onStall: () => abortRef.current?.abort(),
    });
    watchdog.start();

    let sessionFinished = false;
    const body: ReviewTurnInput =
      turn.action === "answer" ? { action: "answer", answer } : turn;

    try {
      await streamReviewSessionTurn(sessionId, body, locale, token, {
        signal: abortRef.current.signal,
        // Same id on every attempt: a resend continues, never re-answers.
        turnId,
        onActivity: watchdog.touch,
        onToken: (chunk) => {
          setWorkingAction(null);
          streamingContentRef.current += chunk;
          setStreamingContent((prev) => prev + chunk);
        },
        onMeta: (meta) => {
          if (meta.status === "pending_review") {
            sessionFinished = true;
            trackEvent({ name: "review_session_finished" });
            seedReportCache(meta);
            router.push(`/review-session/${sessionId}/report`);
            return;
          }

          if (meta.status === "completed") {
            sessionFinished = true;
            trackEvent({ name: "review_session_finished" });
            finishWithoutReport();
            return;
          }

          if (meta.status === "evaluating") {
            setIsEvaluating(true);
            setIsStreaming(false);
            return;
          }

          if (meta.status === "in_progress") {
            handleProgressMeta(meta);
          }
        },
      });

      if (sessionFinished) {
        return "done";
      }

      const aiContent = streamingContentRef.current;
      if (aiContent) {
        setMessages((current) => appendAiMessage(current, aiContent));
      }
      return "done";
    } catch (err) {
      watchdog.stop();
      // A stalled stream was aborted by the watchdog, not by leaving.
      if (watchdog.stalled) return "lost";
      const kind = classifyTurnError(err);

      if (kind === "aborted") {
        // Left mid-turn: whether the turn arrived is unknown.
        return "unknown";
      }

      if (kind === "turn_in_progress") {
        // Still writing the reply this start / resend asks for (e.g. the
        // page was reloaded mid-reply): ask again soon.
        if (isOwnTurnInProgress({ isStart, isResend })) return "busy";
        toast.info(t.review.chat.turnInProgress, {
          id: `review-turn-in-progress-${sessionId}`,
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reviewSession(sessionId),
        });
        // Refused before anything was saved: the answer comes back.
        return "rejected";
      }

      if (isTurnSupersededError(err)) return "superseded";

      if (err instanceof ApiError && err.status === 409) {
        await handleStreamConflict();
        return "done";
      }

      if (kind === "interrupted") return "interrupted";

      toast.error(getErrorMessage(err, t.review.chat.streamFailed));
      void queryClient.invalidateQueries({
        queryKey: queryKeys.reviewSession(sessionId),
      });
      // A refused request never saved the turn; an error inside the
      // stream comes after the server saved it.
      return kind === "rejected" ? "rejected" : "done";
    } finally {
      watchdog.stop();
      setIsStreaming(false);
      setStreamingContent("");
      streamingContentRef.current = "";
      abortRef.current = null;
    }
  }

  useEffect(() => {
    sendTurnRef.current = sendTurn;
  });

  useEffect(() => {
    if (!sessionQuery.isSuccess) return;
    if (session?.status !== "in_progress") return;
    if (messages.length > 0) return;
    if (isStreaming || isEvaluating || isRedirecting) return;
    // Offline: start once the connection is back.
    if (!isOnline) return;
    if (autoStartedForSessionRef.current === sessionId) return;

    autoStartedForSessionRef.current = sessionId;
    void sendTurnRef.current(START_TURN, undefined);
  }, [
    sessionQuery.isSuccess,
    session?.status,
    messages.length,
    isStreaming,
    isEvaluating,
    isRedirecting,
    sessionId,
    isOnline,
  ]);

  function handleStart() {
    if (!isOnline) return;
    void sendTurn(START_TURN, undefined);
  }

  function handleSubmit(content: string) {
    // Another turn is on its way, or no connection: keep the answer where
    // it is (and saved on the device).
    if (turnGateRef.current.isBusy || !isOnline) return;
    // Saved on the device with its turn id until the server has it (see
    // usePersistedDraft).
    const turnId = createTurnId();
    const turn: ReviewTurnInput = { action: "answer", answer: content };
    persistedDraft.markSending(content, turnId);
    setDraft("");
    void sendTurn(turn, turnId).then((outcome) =>
      applyTurnOutcome(turn, turnId, outcome),
    );
  }

  /** Repeat / Skip topic / End session: asks first when it cannot be undone. */
  function handleAction(action: ReviewSessionAction) {
    if (needsConfirmation(action, draft)) {
      setConfirmAction(action === "repeat" ? null : action);
      return;
    }
    runAction(action);
  }

  function runAction(action: ReviewSessionAction) {
    setConfirmAction(null);
    if (turnGateRef.current.isBusy || !isOnline) return;
    // A repeat keeps the draft (same question). Skip and End drop it: it
    // answers the question being left. It comes back if the server refuses.
    const savedDraft = draft;
    if (action !== "repeat") {
      // Discarded on purpose (the confirm said so): drop the saved copy.
      persistedDraft.clear();
      setDraft("");
    }
    setIsEditorExpanded(false);
    setWorkingAction(action);
    const turnId = createTurnId();
    const turn: ReviewTurnInput = { action };
    void sendTurn(turn, turnId).then((outcome) => {
      setWorkingAction(null);
      applyTurnOutcome(turn, turnId, outcome);
      if (outcome === "rejected" && action !== "repeat") {
        setDraft((prev) => (prev.trim() ? prev : savedDraft));
      }
    });
  }

  // Once the session is loaded, put a saved draft back (unless the
  // session already holds its turn), or drop it when the session is over.
  const { restore: restoreDraft, clear: clearDraft } = persistedDraft;
  useEffect(() => {
    if (!session) return;
    if (session.status !== "in_progress") {
      clearDraft();
      return;
    }
    restoreDraft((stored) =>
      stored.turnId &&
      isDraftTurnSaved(session.items, {
        turnId: stored.turnId,
        text: stored.text,
      })
        ? "discard"
        : "restore",
    );
  }, [session, restoreDraft, clearDraft]);

  const currentQuestion = getReviewCurrentQuestion({
    messages,
    isStreaming,
    isEvaluating,
  });

  const displayItems = useMemo(
    () =>
      buildDisplayItems(
        // The pinned card shows the current question.
        withoutCurrentQuestion(messages, currentQuestion),
        isStreaming && !isEvaluating,
        streamingContent,
      ),
    [currentQuestion, isEvaluating, isStreaming, messages, streamingContent],
  );

  const hasTopicDividers = useMemo(
    () => messages.some((message) => message.kind === "topic"),
    [messages],
  );
  const currentItem = progressMeta
    ? session?.items.find(
        (item) => item.id === progressMeta.reviewSessionItemId,
      )
    : undefined;
  const currentTopic = currentItem
    ? formatTopicAngleLabel(currentItem.topic, currentItem.angle)
    : undefined;

  const chatOnlyMessages = useMemo(
    () =>
      displayItems
        .filter(
          (item): item is { type: "message"; message: DisplayMessage } =>
            item.type === "message",
        )
        .map((item) => item.message),
    [displayItems],
  );

  if (sessionQuery.isLoading) {
    return (
      <p className="text-sm text-text-base" role="status">
        {t.review.chat.loading}
      </p>
    );
  }

  // 404 redirects to /study (effect above); any other failure gets a retry.
  const isNotFound =
    sessionQuery.error instanceof ApiError && sessionQuery.error.status === 404;
  if (!session && sessionQuery.isError && !isNotFound) {
    return (
      <AppErrorState
        title={t.review.chat.errorTitle}
        error={sessionQuery.error}
        onRetry={() => void sessionQuery.refetch()}
        isRetrying={sessionQuery.isFetching}
        backHref="/study"
        backLabel={t.study.backToStudy}
        headingLevel={1}
      />
    );
  }

  if (isRedirecting) {
    return (
      <p className="text-sm text-text-base" role="status">
        {t.review.chat.redirecting}
      </p>
    );
  }

  if (session && session.status !== "in_progress" && !isEvaluating) {
    return (
      <p className="text-sm text-text-base" role="status">
        {t.review.chat.redirecting}
      </p>
    );
  }

  const connectionLostNote =
    lostTurn !== null && !isStreaming ? (
      <InterviewConnectionLost
        copy={statusCopy}
        onResume={resumeLostTurn}
        canResume={isOnline}
      />
    ) : null;

  return (
    <div className="flex h-full w-full min-h-0 flex-col doc-scroll:h-auto doc-scroll:flex-1">
      <div className="mb-2 flex shrink-0 items-center justify-between gap-3 sm:mb-4">
        <h1 className="instrument-serif text-xl leading-tight text-ink-black sm:text-2xl">
          {t.review.chat.title}
        </h1>
        <ReviewSessionProgress meta={progressMeta} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {currentQuestion && (
          // As in the interview: on phones in a browser tab the question
          // sticks under the top bar on a white band across the gutters.
          <div className="contents doc-scroll:sticky doc-scroll:top-(--app-sticky-top) doc-scroll:z-10 doc-scroll:-mx-3 doc-scroll:block doc-scroll:bg-paper-white doc-scroll:px-3 doc-scroll:pt-2 doc-scroll:pb-2 doc-scroll:sm:-mx-4 doc-scroll:sm:px-4">
            <InterviewCurrentQuestion
              key={currentQuestion.id}
              content={currentQuestion.content}
              label={currentTopic}
            />
          </div>
        )}

        {/* The expanded editor takes the pane; the list keeps its scroll. */}
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col",
            isEditorExpanded && "invisible h-0 flex-none",
          )}
        >
          {hasTopicDividers ? (
            <ReviewTopicTranscript
              items={displayItems}
              footer={connectionLostNote}
            />
          ) : (
            <InterviewMessageList
              messages={chatOnlyMessages}
              showWelcome={showWelcome}
              onStart={handleStart}
              actionCopy={actionCopy}
              welcomeText={t.review.chat.welcome}
              startLabel={t.review.chat.start}
              footer={connectionLostNote}
            />
          )}
        </div>

        {isEvaluating ? (
          <p
            className="mt-3 flex items-center gap-2 text-sm text-text-base"
            role="status"
          >
            <Loader2
              className="h-5 w-5 shrink-0 animate-spin text-jade-deep"
              aria-hidden
            />
            {t.review.chat.evaluating}
          </p>
        ) : null}

        <InterviewChatInput
          draft={draft}
          onDraftChange={setDraft}
          onSubmit={handleSubmit}
          canSend={canType}
          sendHold={lostTurn !== null ? statusCopy.resumeToSendHint : null}
          isStreaming={isStreaming}
          isFinished={false}
          locale={locale}
          getAccessToken={getAccessToken}
          sttBlocked={isStreaming || isEvaluating}
          isExpanded={isEditorExpanded}
          onExpandedChange={setIsEditorExpanded}
          offline={
            isOnline
              ? null
              : {
                  banner: statusCopy.offlineBanner,
                  hint: statusCopy.offlineHint,
                }
          }
          restoredDraft={
            persistedDraft.isRestored
              ? {
                  label: statusCopy.draftRestored,
                  discard: statusCopy.discard,
                  discardLabel: statusCopy.discardLabel,
                  onDiscard: persistedDraft.discard,
                }
              : null
          }
          renderToolbar={({ isVoicePending }) => (
            <InterviewActionsBar
              copy={actionCopy}
              isEnabled={areReviewActionsEnabled({
                isStreaming,
                isEvaluating,
                isRedirecting,
                isConnectionLost: lostTurn !== null,
                isVoicePending,
                hasQuestion: currentQuestion !== null,
                isOnline,
              })}
              workingAction={workingAction}
              onAction={handleAction}
            />
          )}
        />
        <InterviewActionConfirm
          action={confirmAction}
          hasDraft={draft.trim() !== ""}
          copy={actionCopy}
          onConfirm={runAction}
          onCancel={() => setConfirmAction(null)}
        />
      </div>
    </div>
  );
}
