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

import { AppErrorState, getErrorMessage } from "@/components/app/app-error-state";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { InterviewChatInput } from "@/features/interview/interview-chat-input";
import { InterviewCurrentQuestion } from "@/features/interview/interview-current-question";
import { formatTopicAngleLabel } from "@/features/study/lib/format-topic-angle";
import {
  InterviewMessageList,
  type DisplayMessage,
} from "@/features/interview/interview-message-list";
import { InterviewMessageBubble } from "@/features/interview/interview-message-bubble";
import { useStickToBottom } from "@/features/interview/use-stick-to-bottom";
import { trackEvent } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { reviewSessionsApi } from "@/lib/api/review-sessions";
import { streamReviewSessionTurn } from "@/lib/api/review-session-stream";
import { useReviewSession } from "@/lib/query/hooks/use-review-session";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import type {
  ReviewSession,
  ReviewSessionStreamMeta,
  ReviewSessionStreamMetaProgress,
} from "@/types/review-sessions";

import { getComposerStatusCopy } from "@/features/interview/composer-status-copy";
import { classifyTurnError } from "@/features/interview/lib/turn-errors";
import { createTurnGate, createTurnId } from "@/features/interview/lib/turn-gate";
import { useOnlineStatus } from "@/lib/use-online-status";
import { usePersistedDraft } from "@/features/interview/use-persisted-draft";

import { isLastReviewAnswer } from "./lib/is-last-review-answer";
import { getReviewCurrentQuestion } from "./lib/review-current-question";
import {
  appendAiMessage,
  appendHumanMessage,
  appendTopicDivider,
  type ReviewDisplayMessage,
} from "./lib/review-display-messages";
import { dropUnsentAnswer, isAnswerSaved } from "./lib/review-draft";
import { clearLastReviewSessionId } from "./lib/review-session-storage";
import { ReviewSessionProgress } from "./review-session-progress";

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
function ReviewTopicTranscript({ items }: { items: ReviewDisplayItem[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  useStickToBottom(scrollRef, bottomRef, items);

  return (
    <div
      ref={scrollRef}
      className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-paper-white py-2 sm:space-y-4 sm:rounded-[20px] sm:p-4 sm:shadow-(--shadow-subtle-3) doc-scroll:overflow-visible"
    >
      {items.map((item) => {
        if (item.type === "topic") {
          return <ReviewTopicDivider key={item.id} topic={item.topic} />;
        }

        const message = item.message;
        return (
          <InterviewMessageBubble
            key={message.id}
            role={message.role}
            content={message.content}
            isStreaming={"streaming" in message && Boolean(message.streaming)}
            isTyping={"typing" in message && Boolean(message.typing)}
          />
        );
      })}
      <div ref={bottomRef} aria-hidden />
    </div>
  );
}

function reviewMessageToDisplay(
  message: Extract<ReviewDisplayMessage, { kind: "human" | "ai" }>,
): DisplayMessage {
  return {
    id: message.id,
    role: message.kind,
    content: message.content,
    createdAt: message.createdAt,
    ...(message.kind === "ai" && message.streaming ? { streaming: true } : {}),
  };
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
      message: reviewMessageToDisplay(message),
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
 * How a turn ended, for the answer it carried:
 * - `done`: the server kept the answer (or there was none);
 * - `rejected`: it never kept it, so it goes back into the composer;
 * - `unknown`: the connection dropped and the chat could not be checked;
 *   the answer stays saved on the device for the next visit.
 */
type ReviewTurnOutcome = "done" | "rejected" | "unknown";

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

  const abortRef = useRef<AbortController | null>(null);
  // One turn at a time, decided synchronously (see createTurnGate).
  const turnGateRef = useRef(createTurnGate());
  const streamingContentRef = useRef("");
  const lastItemIndexRef = useRef(-1);
  const sessionItemsRef = useRef(session?.items ?? []);
  const autoStartedForSessionRef = useRef<string | null>(null);
  const sendTurnRef = useRef<
    (answer: string | undefined) => Promise<ReviewTurnOutcome>
  >(async () => "done");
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

  const canSend =
    session?.status === "in_progress" &&
    !isStreaming &&
    !isEvaluating &&
    !isRedirecting;
  const showWelcome =
    messages.length === 0 &&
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
    (meta: Extract<ReviewSessionStreamMeta, { status: "pending_review" }>) => {
      queryClient.setQueryData<ReviewSession>(
        queryKeys.reviewSession(sessionId),
        {
          id: sessionId,
          status: "pending_review",
          interviewLocale: meta.interviewLocale,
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
        router.replace("/study");
      }
    },
    [router, sessionId],
  );

  const handleStreamConflict = useCallback(async () => {
    try {
      const nextSession = await fetchWithAuth((token) =>
        reviewSessionsApi.getById(token, sessionId),
      );
      redirectForSession(nextSession);
    } catch (err) {
      toast.error(
        getErrorMessage(err, t.review.chat.loadFailed),
      );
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
      router.replace("/study");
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
    return () => abortRef.current?.abort();
  }, []);

  /** After a drop: does the session hold this answer? */
  async function checkAnswerSaved(answer: string): Promise<ReviewTurnOutcome> {
    try {
      const latest = await fetchWithAuth((token) =>
        reviewSessionsApi.getById(token, sessionId),
      );
      return isAnswerSaved(latest.items, answer) ? "done" : "rejected";
    } catch {
      return "unknown";
    }
  }

  async function sendTurn(
    answer: string | undefined,
  ): Promise<ReviewTurnOutcome> {
    const gate = turnGateRef.current;
    if (!gate.tryEnter()) return "rejected";

    try {
      const outcome = await runTurn(answer);
      if (outcome === "interrupted") {
        // The connection dropped mid-turn. Resume once without resending
        // the answer: the server replays the pending question, or writes
        // the missing one if the answer was saved.
        await runTurn(undefined, { isResume: true });
        return answer === undefined ? "done" : checkAnswerSaved(answer);
      }
      return outcome;
    } finally {
      gate.leave();
    }
  }

  async function runTurn(
    answer: string | undefined,
    options: { isResume?: boolean } = {},
  ): Promise<ReviewTurnOutcome | "interrupted"> {
    if (answer !== undefined) {
      if (!canSend) {
        return "rejected";
      }

      const trimmedAnswer = answer.trim();
      if (!trimmedAnswer) {
        return "rejected";
      }
    } else if (
      !options.isResume &&
      (isStreaming || isEvaluating || isRedirecting)
    ) {
      return "done";
    }

    const token = await getAccessToken();
    if (!token) {
      toast.error(t.study.notAuthenticated);
      return "rejected";
    }

    const trimmedAnswer = answer?.trim();
    if (trimmedAnswer) {
      setMessages((current) => appendHumanMessage(current, trimmedAnswer));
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

    let pendingReviewComplete = false;

    try {
      await streamReviewSessionTurn(sessionId, trimmedAnswer, locale, token, {
        signal: abortRef.current.signal,
        onToken: (chunk) => {
          streamingContentRef.current += chunk;
          setStreamingContent((prev) => prev + chunk);
        },
        onMeta: (meta) => {
          if (meta.status === "pending_review") {
            pendingReviewComplete = true;
            trackEvent({ name: "review_session_finished" });
            seedReportCache(meta);
            router.push(`/review-session/${sessionId}/report`);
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

      if (pendingReviewComplete) {
        return "done";
      }

      const aiContent = streamingContentRef.current;
      if (aiContent) {
        setMessages((current) => appendAiMessage(current, aiContent));
      }
      return "done";
    } catch (err) {
      const kind = classifyTurnError(err);

      if (kind === "aborted") {
        // Left mid-turn: whether the answer arrived is unknown.
        return "unknown";
      }

      if (kind === "turn_in_progress") {
        toast.info(
          t.review.chat.turnInProgress,
          { id: `review-turn-in-progress-${sessionId}` },
        );
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reviewSession(sessionId),
        });
        // Refused before anything was saved: the answer comes back.
        return "rejected";
      }

      if (err instanceof ApiError && err.status === 409) {
        await handleStreamConflict();
        return "done";
      }

      if (kind === "interrupted" && !options.isResume) {
        return "interrupted";
      }

      toast.error(getErrorMessage(err, t.review.chat.streamFailed));
      void queryClient.invalidateQueries({
        queryKey: queryKeys.reviewSession(sessionId),
      });
      // A refused request never saved the answer; an error inside the
      // stream comes after the server saved it.
      return kind === "rejected" ? "rejected" : "done";
    } finally {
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
    void sendTurnRef.current(undefined);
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
    void sendTurn(undefined);
  }

  function handleSubmit(content: string) {
    // Another turn is on its way, or no connection: keep the answer where
    // it is (and saved on the device).
    if (turnGateRef.current.isBusy || !isOnline) return;
    // Saved on the device until the server has it (see usePersistedDraft).
    const sendId = createTurnId();
    persistedDraft.markSending(content, sendId);
    setDraft("");
    void sendTurn(content).then((outcome) => {
      if (outcome === "done") {
        persistedDraft.confirm(sendId);
        return;
      }
      if (outcome === "rejected") {
        // Never saved: take it out of the chat and give it back, unless a
        // new answer was started meanwhile.
        persistedDraft.release();
        setMessages((current) => dropUnsentAnswer(current, content));
        setDraft((prev) => (prev.trim() ? prev : content));
      }
      // "unknown": the chat shows it; the saved copy waits for the next
      // visit, which checks it against the session.
    });
  }

  // Once the session is loaded, put a saved draft back (unless the
  // session already holds it), or drop it when the session is over.
  const { restore: restoreDraft, clear: clearDraft } = persistedDraft;
  useEffect(() => {
    if (!session) return;
    if (session.status !== "in_progress") {
      clearDraft();
      return;
    }
    restoreDraft((stored) =>
      stored.turnId && isAnswerSaved(session.items, stored.text)
        ? "discard"
        : "restore",
    );
  }, [session, restoreDraft, clearDraft]);

  const displayItems = useMemo(
    () =>
      buildDisplayItems(
        messages,
        isStreaming && !isEvaluating,
        streamingContent,
      ),
    [isEvaluating, isStreaming, messages, streamingContent],
  );

  const hasTopicDividers = useMemo(
    () => messages.some((message) => message.kind === "topic"),
    [messages],
  );

  const currentQuestion = getReviewCurrentQuestion({
    messages,
    isStreaming,
    isEvaluating,
  });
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
    sessionQuery.error instanceof ApiError &&
    sessionQuery.error.status === 404;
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
            <ReviewTopicTranscript items={displayItems} />
          ) : (
            <InterviewMessageList
              messages={chatOnlyMessages}
              showWelcome={showWelcome}
              onStart={handleStart}
              welcomeText={t.review.chat.welcome}
              startLabel={t.review.chat.start}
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
          canSend={canSend}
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
        />
      </div>
    </div>
  );
}
