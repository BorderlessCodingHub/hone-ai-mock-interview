"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { toast } from "sonner";

import { AppErrorState, getErrorMessage } from "@/components/app/app-error-state";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useAuth } from "@/features/auth/session-provider";
import { trackEvent } from "@/lib/analytics";
import { useInterviewLocale } from "@/features/interview-locale/use-interview-locale";
import { interviewApi } from "@/lib/api/interview";
import {
  streamInterviewTurn,
  type InterviewTurnInput,
} from "@/lib/api/interview-stream";
import { useInterviewSession } from "@/lib/query/hooks/use-interview-session";
import { useSessionMessages } from "@/lib/query/hooks/use-session-messages";
import { useSessions } from "@/lib/query/hooks/use-sessions";
import { queryKeys } from "@/lib/query/keys";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type {
  InterviewAction,
  ListMessagesResponse,
  ListSessionsResponse,
  SessionMessage,
  SessionSummary,
  StreamMeta,
} from "@/types/interview";

import {
  InterviewActionConfirm,
  type ConfirmableAction,
} from "./interview-action-confirm";
import { InterviewActionsBar } from "./interview-actions-bar";
import { InterviewChatInput } from "./interview-chat-input";
import { useOnlineStatus } from "@/lib/use-online-status";
import { usePersistedDraft } from "./use-persisted-draft";
import { InterviewCompletionBanner } from "./interview-completion-banner";
import { InterviewConnectionLost } from "./interview-connection-lost";
import { InterviewCurrentQuestion } from "./interview-current-question";
import {
  InterviewMessageList,
  type DisplayMessage,
} from "./interview-message-list";
import {
  getCurrentQuestion,
  withoutCurrentQuestion,
} from "./lib/current-question";
import { toDisplayTurns } from "./lib/display-turns";
import {
  getActionAvailability,
  needsConfirmation,
} from "./lib/interview-actions";
import {
  classifyTurnError,
  getStoredTurn,
  hasReplyLanded,
  REPLY_POLL_ATTEMPTS,
  REPLY_POLL_INTERVAL_MS,
  shouldRestoreDraft,
  shouldRetrySameTurn,
} from "./lib/turn-errors";
import {
  createStallWatchdog,
  gateForConnection,
  replyWaitAttempts,
} from "./lib/connection-status";

import { resolveStoredDraft } from "./lib/draft-storage";
import { createTurnGate, createTurnId } from "./lib/turn-gate";
import { getUnansweredTurn } from "./lib/turn-recovery";
import { getInterviewReadyMessage } from "./interview-ready-message";
import { InterviewReviewPanel } from "./interview-review-panel";

/** How long the "was my answer saved?" check may take after a drop. */
const TURN_CHECK_TIMEOUT_MS = 10_000;

type LostTurn = {

  turn: InterviewTurnInput;
  turnId: string;
  /** The answer, when the server may not have it (it is not in the chat). */
  pending: SessionMessage | null;
};

export function InterviewChat({ sessionId }: { sessionId: string }) {
  const { getAccessToken, fetchWithAuth } = useAuth();
  // The interview language (what the AI speaks, and the ready message);
  // every label on screen follows the app language (`t`).
  const { locale } = useInterviewLocale();
  const { t } = useAppLocale();
  const copy = t.interview.chat;
  const queryClient = useQueryClient();
  const messagesQuery = useSessionMessages(sessionId);
  const sessionsQuery = useSessions();
  const sessionDetailQuery = useInterviewSession(sessionId);
  const [draft, setDraft] = useState("");
  const [isEditorExpanded, setIsEditorExpanded] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [pendingHuman, setPendingHuman] = useState<SessionMessage | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const unmountedRef = useRef(false);
  // One turn at a time, decided synchronously (see createTurnGate).
  const turnGateRef = useRef(createTurnGate());
  const streamingContentRef = useRef("");
  const autoStartedForSessionRef = useRef<string | null>(null);
  const sendMessageRef = useRef<(content: string) => Promise<boolean>>(
    async () => false,
  );
  // The Repeat / Skip / End on its way (spinner on its chip until the
  // interviewer starts replying), and the one waiting for confirmation.
  const [workingAction, setWorkingAction] = useState<InterviewAction | null>(
    null,
  );
  const [confirmAction, setConfirmAction] = useState<ConfirmableAction | null>(
    null,
  );
  const actionCopy = t.interview.actions;
  const [viewMode, setViewMode] = useState<"chat" | "review">("chat");
  const [isRetrying, setIsRetrying] = useState(false);
  // A turn whose reply could not be recovered automatically: the chat shows
  // "Connection lost" with Resume (the same turn id) instead of "typing…".
  const [lostTurn, setLostTurn] = useState<LostTurn | null>(null);
  const statusCopy = t.interview.composerStatus;
  const persistedDraft = usePersistedDraft({
    scope: "interview",
    sessionId,
    draft,
    setDraft,
  });

  function openReview(source: "toggle" | "link" | "banner") {
    if (viewMode !== "review") {
      trackEvent({ name: "interview_review_viewed", properties: { source } });
    }
    setViewMode("review");
  }

  // The list only holds the 50 most recent sessions; older ones come from the
  // detail query so they still open as finished.
  const session =
    sessionsQuery.data?.sessions.find((s) => s.id === sessionId) ??
    sessionDetailQuery.data;
  const displayTurns =
    session != null
      ? toDisplayTurns(session.turnCount, session.maxTurns)
      : null;
  const isFinished = session?.isFinished ?? false;
  const atTurnLimit = session != null && session.turnCount >= session.maxTurns;
  const isCompleted = isFinished || atTurnLimit;
  const canSend = !isCompleted && !isStreaming;
  // Offline, typing stays open but Send / Repeat / Skip / End wait.
  const isOnline = useOnlineStatus();
  const endedEarly = session?.endedEarly ?? false;

  const reviewGenerationStatus =
    sessionDetailQuery.data?.reviewGenerationStatus ??
    session?.reviewGenerationStatus;
  // Server-backed "already rated" state: prefer the detail query, fall back
  // to the list row (both are updated in place when the user rates).
  const sessionFeedback = sessionDetailQuery.data
    ? sessionDetailQuery.data.feedback
    : session?.feedback;

  const serverMessages = messagesQuery.data
    ? [...messagesQuery.data.pages].reverse().flatMap((page) => page.messages)
    : [];
  const showWelcome =
    serverMessages.length === 0 && !isStreaming && !pendingHuman;

  const displayMessages: DisplayMessage[] = [...serverMessages];

  if (pendingHuman && !displayMessages.some((m) => m.id === pendingHuman.id)) {
    displayMessages.push(pendingHuman);
  }

  // The lost turn's state on the server: once its reply is there (a
  // refetch, another tab), the note goes away.
  const lostTurnOnServer = lostTurn
    ? getStoredTurn(serverMessages, lostTurn.turnId)
    : null;
  const showConnectionLost =
    lostTurn !== null && !isStreaming && !lostTurnOnServer?.replySaved;
  if (
    showConnectionLost &&
    lostTurn.pending &&
    !lostTurnOnServer?.humanSaved
  ) {
    displayMessages.push(lostTurn.pending);
  }

  if (isStreaming) {
    if (streamingContent) {
      displayMessages.push({
        id: "streaming",
        role: "ai",
        content: streamingContent,
        createdAt: new Date().toISOString(),
        streaming: true,
      });
    } else {
      displayMessages.push({
        id: "typing",
        role: "ai",
        content: "",
        createdAt: new Date().toISOString(),
        typing: true,
      });
    }
  }

  const currentQuestion = getCurrentQuestion({
    messages: serverMessages,
    isCompleted,
    isStreaming,
    hasPendingHuman: pendingHuman !== null,
  });

  const updateSessionMeta = useCallback(
    (meta: StreamMeta) => {
      queryClient.setQueryData<ListSessionsResponse>(
        queryKeys.sessions,
        (old) => {
          if (!old) return old;
          return {
            ...old,
            sessions: old.sessions.map((s) =>
              s.id === sessionId
                ? {
                    ...s,
                    turnCount: meta.turnCount,
                    maxTurns: meta.maxTurns,
                    isFinished: meta.isFinished,
                    ...(meta.endedEarly != null
                      ? { endedEarly: meta.endedEarly }
                      : {}),
                    ...(meta.reviewGenerationStatus != null
                      ? {
                          reviewGenerationStatus: meta.reviewGenerationStatus,
                          reviewGenerationError: null,
                        }
                      : {}),
                  }
                : s,
            ),
          };
        },
      );

      queryClient.setQueryData<SessionSummary>(
        queryKeys.session(sessionId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            turnCount: meta.turnCount,
            maxTurns: meta.maxTurns,
            isFinished: meta.isFinished,
            ...(meta.endedEarly != null
              ? { endedEarly: meta.endedEarly }
              : {}),
            ...(meta.reviewGenerationStatus != null
              ? {
                  reviewGenerationStatus: meta.reviewGenerationStatus,
                  reviewGenerationError: null,
                }
              : {}),
          };
        },
      );
    },
    [queryClient, sessionId],
  );

  const mergeStreamedMessages = useCallback(
    (
      human: InterviewTurnInput,
      aiContent: string,
      pendingId: string,
      options: { includeHuman?: boolean } = {},
    ) => {
      queryClient.setQueryData<
        InfiniteData<ListMessagesResponse, string | undefined>
      >(queryKeys.sessionMessages(sessionId), (old) => {
        const [latestPage, ...olderPages] = old?.pages ?? [];
        const pageParams = old?.pageParams ?? [undefined];

        const existing = latestPage?.messages ?? [];
        const withoutCurrentPending = existing.filter(
          (m) => m.id !== pendingId,
        );

        const next: SessionMessage[] = [...withoutCurrentPending];

        // A recovered turn's answer is already in the list.
        if (options.includeHuman !== false) {
          next.push({
            id: pendingId,
            role: "human",
            content: human.content ?? "",
            createdAt: new Date().toISOString(),
            kind: human.action ?? "answer",
          });
        }

        if (aiContent) {
          next.push({
            id: `optimistic-ai-${Date.now()}`,
            role: "ai",
            content: aiContent,
            createdAt: new Date().toISOString(),
          });
        }

        const updatedLatestPage: ListMessagesResponse = {
          messages: next,
          hasMore: latestPage?.hasMore ?? false,
        };

        return {
          pages: [updatedLatestPage, ...olderPages],
          pageParams,
        };
      });
    },
    [queryClient, sessionId],
  );

  /** Refetch the chat and the session from the server after any turn. */
  const resyncAfterTurn = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.sessionMessages(sessionId),
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.session(sessionId),
    });
    void queryClient.invalidateQueries({ queryKey: queryKeys.sessions });
  }, [queryClient, sessionId]);

  const fetchLatestMessages = useCallback(
    () =>
      fetchWithAuth((token) =>
        interviewApi.getMessages(sessionId, token, { limit: 5 }),
      ).then((page) => page.messages),
    [fetchWithAuth, sessionId],
  );

  /** Whether the server kept this turn (after a drop, before giving text back). */
  const isTurnSaved = useCallback(
    async (turnId: string): Promise<boolean | undefined> => {
      // A dead connection may never answer: give up after a while.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), TURN_CHECK_TIMEOUT_MS);
      });
      try {
        return await Promise.race([
          fetchLatestMessages().then(
            (messages) => getStoredTurn(messages, turnId).humanSaved,
          ),
          timeout,
        ]);
      } catch {
        return undefined;
      } finally {
        clearTimeout(timer);
      }
    },
    [fetchLatestMessages],
  );

  /**
   * Polls the newest messages until the reply lands: the reply of `turnId`,
   * or (null) any interviewer message after the last candidate one. Gives
   * up after a while; the chat is refetched either way.
   */
  const waitForReply = useCallback(
    async (
      turnId: string | null,
      attempts: number = REPLY_POLL_ATTEMPTS,
    ): Promise<boolean> => {
      for (let attempt = 0; attempt < attempts; attempt++) {
        await new Promise((resolve) =>
          setTimeout(resolve, REPLY_POLL_INTERVAL_MS),
        );
        if (unmountedRef.current) return false;
        try {
          if (hasReplyLanded(await fetchLatestMessages(), turnId)) return true;
        } catch {
          // Keep waiting: one failed poll says nothing about the reply.
        }
      }
      return false;
    },
    [fetchLatestMessages],
  );

  async function handleRetryReviewGeneration() {
    try {
      setIsRetrying(true);
      const updated = await fetchWithAuth((token) =>
        interviewApi.retryReviewGeneration(sessionId, token),
      );
      queryClient.setQueryData(queryKeys.session(sessionId), updated);
      queryClient.setQueryData<ListSessionsResponse>(
        queryKeys.sessions,
        (old) => {
          if (!old) return old;
          return {
            ...old,
            sessions: old.sessions.map((s) =>
              s.id === sessionId ? { ...s, ...updated } : s,
            ),
          };
        },
      );
    } catch (err) {
      toast.error(getErrorMessage(err, copy.retryFailed));
    } finally {
      setIsRetrying(false);
    }
  }

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      abortRef.current?.abort();
    };
  }, []);

  /**
   * Streams one turn: an answer, or a Repeat / Skip / End action. Resolves
   * to false when the turn was rejected before the interviewer got it (not
   * signed in, or the server refused the request), so the caller can give
   * the answer back to the composer.
   */
  /**
   * `recovery`: resend a saved answer that has no reply yet (same turn id),
   * e.g. after a reload mid-reply. Its answer is already on screen.
   */
  async function sendTurn(
    turn: InterviewTurnInput,
    options: { turnId?: string; recovery?: boolean } = {},
  ): Promise<boolean> {
    if ((!turn.action && !turn.content) || !canSend) return false;

    const gate = turnGateRef.current;
    // A turn is already on its way (double tap, Start racing the automatic
    // start): this one is a duplicate, drop it without giving text back.
    if (!gate.tryEnter()) return true;
    // Any new turn (or the resumed one) replaces the "Connection lost" note.
    setLostTurn(null);

    try {
      return await runTurn(
        turn,
        options.turnId ?? createTurnId(),
        options.recovery ?? false,
      );
    } finally {
      gate.leave();
    }
  }

  async function runTurn(
    turn: InterviewTurnInput,
    turnId: string,
    recovery: boolean,
  ): Promise<boolean> {
    const token = await getAccessToken();
    if (!token) {
      toast.error(copy.notAuthenticated);
      return false;
    }

    const pendingId = `pending-human-${Date.now()}`;
    if (!recovery) {
      setPendingHuman({
        id: pendingId,
        role: "human",
        content: turn.content ?? "",
        createdAt: new Date().toISOString(),
        kind: turn.action ?? "answer",
        turnId,
      });
    }
    setIsStreaming(true);

    let retries = 0;
    // No byte (token or heartbeat) for a while: the connection is gone
    // even if the browser has not noticed. Stop waiting and offer Resume.
    const watchdog = createStallWatchdog({
      onStall: () => abortRef.current?.abort(),
    });
    // Shown with "Connection lost" when the answer may not be on the
    // server yet (it is not in the chat then).
    const pendingAnswer: SessionMessage | null = recovery
      ? null
      : {
          id: `lost-${turnId}`,
          role: "human",
          content: turn.content ?? "",
          createdAt: new Date().toISOString(),
          kind: turn.action ?? "answer",
          turnId,
        };

    try {
      while (true) {
        setStreamingContent("");
        streamingContentRef.current = "";
        abortRef.current = new AbortController();
        watchdog.start();

        try {
          await streamInterviewTurn(sessionId, turn, locale, token, {
            signal: abortRef.current.signal,
            // Same id on every attempt: a resend replays, never re-answers.
            turnId,
            onActivity: watchdog.touch,
            onToken: (chunk) => {
              streamingContentRef.current += chunk;
              setStreamingContent((prev) => prev + chunk);
              setWorkingAction(null);
            },
            onMeta: (meta) => {
              updateSessionMeta(meta);
              if (meta.isFinished) {
                trackEvent({
                  name: "interview_completed",
                  properties: { turns: meta.maxTurns },
                });
                toast.success(
                  meta.endedEarly
                    ? actionCopy.endedToast
                    : copy.finishedToast,
                  // A replayed final turn must not toast twice.
                  { id: `interview-finished-${sessionId}` },
                );
              }
            },
          });

          // The reply is complete ([DONE]): the server has the turn.
          persistedDraft.confirm(turnId);
          mergeStreamedMessages(turn, streamingContentRef.current, pendingId, {
            includeHuman: !recovery,
          });
          setIsStreaming(false);
          setStreamingContent("");
          setPendingHuman(null);
          return true;
        } catch (err) {
          watchdog.stop();
          // A stalled stream was aborted by the watchdog, not the user.
          const kind = watchdog.stalled ? "interrupted" : classifyTurnError(err);

          if (kind === "aborted") return true;

          // After a long silence, a second wait would double it: go
          // straight to Resume.
          if (!watchdog.stalled && shouldRetrySameTurn(kind, retries)) {
            // The connection dropped: send the same turn again. The server
            // replays the reply if it finished, or says it is still on it.
            retries += 1;
            continue;
          }

          if (kind === "turn_in_progress") {
            // After our own resend (or a recovery), the running turn is
            // this one: keep the typing state and wait for its reply.
            const ownTurnRunning = retries > 0 || recovery;
            if (ownTurnRunning) {
              // Not forever: after the stall timeout, offer Resume.
              const landed = await waitForReply(
                turnId,
                replyWaitAttempts(REPLY_POLL_INTERVAL_MS),
              );
              if (landed) {
                persistedDraft.confirm(turnId);
              } else if (!unmountedRef.current) {
                setLostTurn({ turn, turnId, pending: null });
              }
              return !shouldRestoreDraft(kind, true);
            }
            // Another tab or tap is being answered: say so, give the
            // answer back now (it was not saved) and catch up with that
            // reply in the background.
            toast.info(copy.turnInProgress, {
              id: `turn-in-progress-${sessionId}`,
            });
            void waitForReply(null).then(resyncAfterTurn);
            return !shouldRestoreDraft(kind, false);
          }

          if (kind === "interrupted") {
            const saved = await isTurnSaved(turnId);
            if (shouldRestoreDraft(kind, saved)) {
              // Never reached the server: the answer goes back to the
              // composer, to send again.
              toast.error(getErrorMessage(err, copy.streamFailed));
              return false;
            }
            // Saved, or unknown (no network to check): say so in the chat
            // and let the candidate resume the same turn.
            if (!unmountedRef.current) {
              setLostTurn({
                turn,
                turnId,
                pending: saved === true ? null : pendingAnswer,
              });
            }
            return true;
          }

          toast.error(getErrorMessage(err, copy.streamFailed));

          return !shouldRestoreDraft(kind);
        }
      }
    } finally {
      watchdog.stop();
      // Whatever happened, show what the server really has.
      resyncAfterTurn();
      setIsStreaming(false);
      setStreamingContent("");
      streamingContentRef.current = "";
      setPendingHuman(null);
      setWorkingAction(null);
      abortRef.current = null;
    }
  }

  function sendMessage(content: string): Promise<boolean> {
    return sendTurn({ content });
  }

  useEffect(() => {
    sendMessageRef.current = sendMessage;
  });

  useEffect(() => {
    if (!messagesQuery.isSuccess) return;
    if (serverMessages.length > 0) return;
    if (isCompleted || isStreaming || pendingHuman) return;
    // Offline: start once the connection is back.
    if (!isOnline) return;
    if (autoStartedForSessionRef.current === sessionId) return;

    autoStartedForSessionRef.current = sessionId;
    void sendMessageRef.current(getInterviewReadyMessage(locale));
  }, [
    messagesQuery.isSuccess,
    serverMessages.length,
    sessionId,
    locale,
    isCompleted,
    isStreaming,
    pendingHuman,
    isOnline,
  ]);

  function handleSend(content: string) {
    // Another turn is on its way, or no connection: keep the answer where
    // it is (and saved on the device).
    if (turnGateRef.current.isBusy || !isOnline) return;
    const turnId = createTurnId();
    // Saved with its turn id until the server confirms it: a send that
    // never arrives (tab discarded, network gone) still has its text.
    persistedDraft.markSending(content, turnId);
    setDraft("");
    void sendTurn({ content }, { turnId }).then((accepted) => {
      // Give a rejected answer back, unless a new one was started meanwhile.
      if (!accepted) {
        persistedDraft.release();
        setDraft((prev) => (prev.trim() ? prev : content));
      }
    });
  }

  /** Repeat / Skip / End: asks first when it cannot be undone. */
  function handleAction(action: InterviewAction) {
    if (action !== "repeat" && needsConfirmation(action, draft)) {
      setConfirmAction(action);
      return;
    }
    runAction(action);
  }

  function runAction(action: InterviewAction) {
    setConfirmAction(null);
    if (!isOnline) return;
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
    void sendTurn({ action }).then((accepted) => {
      if (!accepted && action !== "repeat") {
        setDraft((prev) => (prev.trim() ? prev : savedDraft));
      }
    });
  }

  // A saved answer with no reply (reload mid-reply, a lost connection, a
  // failed run): resend the same turn once. The server replays the reply,
  // says it is still writing it (we then wait for it), or writes it now.
  const unansweredTurn = messagesQuery.isSuccess
    ? getUnansweredTurn({
        messages: serverMessages,
        isFinished,
        isBusy: isStreaming || pendingHuman !== null,
      })
    : null;
  const unansweredId = unansweredTurn?.message.id ?? null;
  const recoveredForRef = useRef<string | null>(null);
  const [recoveryCheck, setRecoveryCheck] = useState(0);
  const recoverTurnRef = useRef<() => void>(() => {});

  useEffect(() => {
    recoverTurnRef.current = () => {
      const resend = unansweredTurn?.resend;
      if (!resend) return;
      void sendTurn(resend.turn, { turnId: resend.turnId, recovery: true });
    };
  });

  /** Resume: the lost turn again, same turn id (replayed, never re-run). */
  function resumeLostTurn() {
    const lost = lostTurn;
    if (!lost || !navigator.onLine) return;
    const { humanSaved } = getStoredTurn(serverMessages, lost.turnId);
    void sendTurn(lost.turn, {
      turnId: lost.turnId,
      // Already in the chat: do not show it twice.
      recovery: humanSaved,
    }).then((accepted) => {
      // Refused before the server kept it: back into the composer.
      const content = lost.turn.content;
      if (!accepted && content) {
        persistedDraft.release();
        setDraft((prev) => (prev.trim() ? prev : content));
      }
    });
  }
  const resumeLostTurnRef = useRef(resumeLostTurn);
  const lostTurnId = lostTurn?.turnId ?? null;
  const unansweredTurnId = unansweredTurn?.message.turnId ?? null;
  useEffect(() => {
    resumeLostTurnRef.current = resumeLostTurn;
  });

  useEffect(() => {
    if (!unansweredId) return;
    // Offline: the `online` event checks again.
    if (!navigator.onLine) return;
    // Already shown as "Connection lost": Resume (or coming back) does it.
    if (lostTurnId && unansweredTurnId === lostTurnId) return;
    if (recoveredForRef.current === unansweredId) return;
    recoveredForRef.current = unansweredId;
    recoverTurnRef.current();
  }, [unansweredId, unansweredTurnId, lostTurnId, recoveryCheck]);

  // Coming back to the tab or the network: refetch, and check again.
  useEffect(() => {
    function recheck() {
      if (document.visibilityState !== "visible") return;
      recoveredForRef.current = null;
      resyncAfterTurn();
      setRecoveryCheck((n) => n + 1);
      // A lost reply is asked for again as soon as we are back.
      resumeLostTurnRef.current();
    }
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("online", recheck);
    return () => {
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("online", recheck);
    };
  }, [resyncAfterTurn]);

  // Once the chat and the session are loaded, put a saved draft back, or
  // drop it when the interview is over. A draft that was being sent is
  // checked against the chat: kept while its answer waits for a reply,
  // dropped once replied, restored when the server never got it.
  const { restore: restoreDraft, clear: clearDraft } = persistedDraft;
  const messagesData = messagesQuery.data;
  const hasSession = session != null;
  useEffect(() => {
    if (!messagesData || !hasSession) return;
    if (isCompleted) {
      clearDraft();
      return;
    }
    const messages = messagesData.pages.flatMap((page) => page.messages);
    restoreDraft((stored) =>
      resolveStoredDraft(
        stored,
        stored.turnId
          ? getStoredTurn(messages, stored.turnId)
          : { humanSaved: false, replySaved: false },
      ),
    );
  }, [messagesData, hasSession, isCompleted, restoreDraft, clearDraft]);

  // A reply that arrives another way (a replay after reload, the resume
  // check, a refetch) also confirms the answer that was being sent.
  const { getSendingTurnId, confirm: confirmDraft } = persistedDraft;
  useEffect(() => {
    const turnId = getSendingTurnId();
    if (!turnId || !messagesData) return;
    const messages = messagesData.pages.flatMap((page) => page.messages);
    if (getStoredTurn(messages, turnId).replySaved) confirmDraft(turnId);
  }, [messagesData, getSendingTurnId, confirmDraft]);

  function handleStart() {
    if (!isOnline) return;
    void sendMessage(getInterviewReadyMessage(locale));
  }

  // A finished interview has no composer to expand.
  const isEditorOpen = isEditorExpanded && !isCompleted;

  if (messagesQuery.isLoading) {
    return (
      <p className="text-sm text-text-base" role="status">
        {copy.loading}
      </p>
    );
  }

  if (messagesQuery.error && !messagesQuery.data) {
    const isNotFound =
      messagesQuery.error instanceof ApiError &&
      messagesQuery.error.status === 404;

    return (
      <AppErrorState
        title={
          isNotFound
            ? copy.notFound
            : copy.loadFailed
        }
        error={messagesQuery.error}
        fallbackMessage={copy.loadFailedMessage}
        onRetry={isNotFound ? undefined : () => void messagesQuery.refetch()}
        isRetrying={messagesQuery.isFetching}
        backHref="/dashboard"
        backLabel={copy.backToDashboard}
      />
    );
  }

  return (
    <div className="flex flex-col h-full w-full min-h-0 doc-scroll:h-auto doc-scroll:flex-1">
      {/* Phones get one compact status row (turn count + Chat/Review); the
          title is visually hidden there to leave the height to the chat. */}
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 sm:mb-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
          <h2 className="instrument-serif shrink-0 text-2xl leading-tight text-ink-black max-sm:sr-only">
            {copy.title}
          </h2>
          {displayTurns &&
            (isCompleted && endedEarly ? (
              <p
                className="inline-flex shrink-0 items-center gap-1.5 text-xs text-text-base"
                data-testid="interview-ended-early-status"
              >
                <Flag className="size-3.5 text-text-soft" aria-hidden />
                {/* The end action leaves the turn count as is, so the
                    same "Turn X / Y" numbers read "X of Y questions". */}
                {actionCopy.endedEarlyStatus(
                  displayTurns.turnCount,
                  displayTurns.maxTurns,
                )}
              </p>
            ) : (
              <p className="shrink-0 text-xs text-text-base">
                {copy.turnProgress(
                  displayTurns.turnCount,
                  displayTurns.maxTurns,
                )}
                {isCompleted && ` · ${copy.finished}`}
              </p>
            ))}

          {isCompleted && (
            <div
              className="flex rounded-full border border-border-hairline bg-mist-gray p-0.5 max-sm:ml-auto"
              role="group"
              aria-label={copy.viewSwitchLabel}
            >
              <button
                type="button"
                onClick={() => setViewMode("chat")}
                aria-pressed={viewMode === "chat"}
                className={cn(
                  "min-h-11 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
                  viewMode === "chat"
                    ? "bg-paper-white text-ink-black shadow-sm"
                    : "text-text-base hover:text-ink-black",
                )}
              >
                {copy.viewChat}
              </button>
              <button
                type="button"
                onClick={() => openReview("toggle")}
                aria-pressed={viewMode === "review"}
                className={cn(
                  "min-h-11 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
                  viewMode === "review"
                    ? "bg-paper-white text-ink-black shadow-sm"
                    : "text-text-base hover:text-ink-black",
                )}
              >
                {copy.viewReview}
              </button>
            </div>
          )}
        </div>

        {isCompleted && viewMode === "chat" && (
          <button
            type="button"
            onClick={() => openReview("link")}
            // Phones already have the Chat/Review switch; skip the duplicate row.
            className="hidden min-h-11 shrink-0 cursor-pointer items-center rounded-sm text-sm sm:inline-flex font-medium text-jade-deep underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            {copy.openReview}
          </button>
        )}
      </div>

      {viewMode === "chat" ? (
        <div className="flex-1 flex flex-col min-h-0">
          {currentQuestion && (
            // When the document scrolls (phones in a browser tab) the
            // question sticks under the top bar on a white band across the
            // pane's gutters, so messages pass under it unseen.
            <div className="contents doc-scroll:sticky doc-scroll:top-(--app-sticky-top) doc-scroll:z-10 doc-scroll:-mx-3 doc-scroll:block doc-scroll:bg-paper-white doc-scroll:px-3 doc-scroll:pt-2 doc-scroll:pb-2 doc-scroll:sm:-mx-4 doc-scroll:sm:px-4">
              <InterviewCurrentQuestion
                key={currentQuestion.id}
                content={currentQuestion.content}
              />
            </div>
          )}

          {/* The expanded editor takes the pane; the list keeps its scroll. */}
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col",
              isEditorOpen && "invisible h-0 flex-none",
            )}
          >
            <InterviewMessageList
              // The pinned card shows the current question.
              messages={withoutCurrentQuestion(
                displayMessages,
                currentQuestion,
              )}
              showWelcome={showWelcome}
              onStart={handleStart}
              welcomeText={copy.welcome}
              startLabel={getInterviewReadyMessage(locale)}
              hasMoreOlder={messagesQuery.hasNextPage}
              isLoadingOlder={messagesQuery.isFetchingNextPage}
              onLoadOlder={() => void messagesQuery.fetchNextPage()}
              actionCopy={actionCopy}
              footer={
                showConnectionLost ? (
                  <InterviewConnectionLost
                    copy={statusCopy}
                    onResume={resumeLostTurn}
                    canResume={isOnline}
                  />
                ) : null
              }
            />
          </div>

          {isCompleted && (
            <div className="mt-2 max-h-[45%] shrink-0 overflow-y-auto overscroll-contain sm:mt-4 md:max-h-none md:overflow-visible doc-scroll:max-h-none doc-scroll:overflow-visible">
              <InterviewCompletionBanner
                sessionId={sessionId}
                feedback={sessionFeedback}
                onViewReview={() => openReview("banner")}
                title={endedEarly ? actionCopy.endedBanner : undefined}
              />
            </div>
          )}

          <InterviewChatInput
            draft={draft}
            onDraftChange={setDraft}
            onSubmit={handleSend}
            canSend={canSend}
            isStreaming={isStreaming}
            isFinished={isCompleted}
            locale={locale}
            getAccessToken={getAccessToken}
            sttBlocked={isStreaming}
            isExpanded={isEditorOpen}
            onExpandedChange={setIsEditorExpanded}
            restoredDraft={
              persistedDraft.isRestored && !isCompleted
                ? {
                    label: statusCopy.draftRestored,
                    discard: statusCopy.discard,
                    discardLabel: statusCopy.discardLabel,
                    onDiscard: persistedDraft.discard,
                  }
                : null
            }
            offline={
              !isOnline && !isCompleted
                ? {
                    banner: statusCopy.offlineBanner,
                    hint: statusCopy.offlineHint,
                  }
                : null
            }
            renderToolbar={({ isVoicePending }) => {
              const availability = getActionAvailability({
                isCompleted,
                isStreaming,
                isVoicePending,
                // Also usable when the last answer has no reply, so the
                // candidate is never stuck (Repeat asks the question again).
                hasQuestion:
                  currentQuestion !== null || unansweredTurn !== null,
              });
              if (!availability.isVisible) return null;
              const gate = gateForConnection({
                isOnline,
                canSend,
                actionsEnabled: availability.isEnabled,
              });
              return (
                <InterviewActionsBar
                  copy={actionCopy}
                  isEnabled={gate.actionsEnabled}
                  workingAction={workingAction}
                  onAction={handleAction}
                />
              );
            }}
          />
          <InterviewActionConfirm
            action={confirmAction}
            hasDraft={draft.trim() !== ""}
            copy={actionCopy}
            onConfirm={runAction}
            onCancel={() => setConfirmAction(null)}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto min-h-0 doc-scroll:overflow-visible">
          <InterviewReviewPanel
            sessionId={sessionId}
            messages={serverMessages}
            reviewGenerationStatus={reviewGenerationStatus}
            endedEarly={endedEarly}
            actionCopy={actionCopy}
            onRetryReviewGeneration={handleRetryReviewGeneration}
            isRetrying={isRetrying}
          />
        </div>
      )}
    </div>
  );
}
