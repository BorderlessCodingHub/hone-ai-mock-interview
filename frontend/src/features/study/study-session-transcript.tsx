"use client";

import { useMemo } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { AppEmptyState } from "@/components/app/app-empty-state";
import {
  InterviewMessageList,
  type DisplayMessage,
} from "@/features/interview/interview-message-list";
import { useReviewSession } from "@/lib/query/hooks/use-review-session";

import { deriveReviewResultsSummary } from "./lib/derive-review-results-summary";
import {
  toChatDisplayMessage,
  type ReviewDisplayMessage,
} from "./lib/review-display-messages";
import { turnsToDisplayMessages } from "./lib/turns-to-display-messages";
import { ReviewHistoryResultCard } from "./review-history-result-card";
import { ReviewTranscriptMessage } from "./review-transcript-message";
import { EndedEarlyBadge } from "@/features/interview/ended-early-badge";
import { AppErrorState } from "@/components/app/app-error-state";

type StudySessionTranscriptProps = {
  sessionId: string;
  onBack?: () => void;
};

function ReviewTopicDivider({ topic }: { topic: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="h-px flex-1 bg-border-hairline" />
      <span className="text-xs font-medium text-text-base">{topic}</span>
      <div className="h-px flex-1 bg-border-hairline" />
    </div>
  );
}

export function StudySessionTranscript({
  sessionId,
  onBack,
}: StudySessionTranscriptProps) {
  const { t } = useAppLocale();
  const sessionQuery = useReviewSession(sessionId);
  const session = sessionQuery.data;

  const displayMessages = useMemo(
    () => (session ? turnsToDisplayMessages(session.items) : []),
    [session],
  );

  const qaMessages = useMemo(
    () =>
      displayMessages.filter(
        (
          message,
        ): message is Extract<ReviewDisplayMessage, { kind: "human" | "ai" }> =>
          message.kind === "human" || message.kind === "ai",
      ),
    [displayMessages],
  );

  const hasTopicDividers = displayMessages.some(
    (message) => message.kind === "topic",
  );

  const chatOnlyMessages = useMemo<DisplayMessage[]>(
    () => qaMessages.map(toChatDisplayMessage),
    [qaMessages],
  );

  const resultsSummary = useMemo(
    () =>
      session ? deriveReviewResultsSummary(session.items, "confirmed") : null,
    [session],
  );

  return (
    <div className="flex h-full w-full min-h-0 flex-col overflow-y-auto doc-scroll:h-auto doc-scroll:flex-1 doc-scroll:overflow-visible">
      <div className="mb-4 flex shrink-0 items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-sm text-sm font-medium text-jade-deep transition-colors md:min-h-0 hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {t.common.back}
          </button>
        )}
        <h1 className="instrument-serif text-2xl leading-tight text-ink-black">
          {t.study.transcript.title}
        </h1>
      </div>

      {sessionQuery.isLoading && (
        <div
          className="flex items-center gap-2 py-12 text-sm text-text-base"
          role="status"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          {t.study.transcript.loading}
        </div>
      )}

      {sessionQuery.error && (
        <AppErrorState
          variant="inline"
          title={t.study.transcript.errorTitle}
          error={sessionQuery.error}
          fallbackMessage={t.study.transcript.errorFallback}
          onRetry={() => void sessionQuery.refetch()}
          isRetrying={sessionQuery.isFetching}
          className="my-6"
        />
      )}

      {!sessionQuery.isLoading &&
        !sessionQuery.error &&
        session &&
        resultsSummary && (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <p className="text-sm text-text-base">
                {[
                  t.review.summary.topicsReviewed(resultsSummary.topicCount),
                  t.review.summary.markedLearned(resultsSummary.learnedCount),
                  t.review.summary.priorityChanges(
                    resultsSummary.priorityChangeCount,
                  ),
                ].join(" · ")}
              </p>
              {session.endedEarly ? (
                <EndedEarlyBadge label={t.review.actions.endedEarly} />
              ) : null}
            </div>

            <ul className="list-none space-y-4">
              {session.items.map((item) => (
                <ReviewHistoryResultCard
                  key={item.id}
                  item={item}
                  locale={session.interviewLocale ?? "en"}
                />
              ))}
            </ul>

            <h2 className="instrument-serif shrink-0 text-xl leading-tight text-ink-black">
              {t.study.transcript.heading}
            </h2>

            {qaMessages.length === 0 ? (
              <AppEmptyState
                title={t.study.transcript.emptyTitle}
                description={t.study.transcript.emptyDescription}
              />
            ) : hasTopicDividers ? (
              <div className="flex-1 space-y-4 overflow-y-auto rounded-[20px] bg-paper-white p-4 shadow-(--shadow-subtle-3) doc-scroll:overflow-visible">
                {displayMessages.map((message) => {
                  if (message.kind === "topic") {
                    return (
                      <ReviewTopicDivider
                        key={message.id}
                        topic={message.topic}
                      />
                    );
                  }

                  return (
                    <ReviewTranscriptMessage
                      key={message.id}
                      message={toChatDisplayMessage(message)}
                    />
                  );
                })}
              </div>
            ) : (
              <InterviewMessageList
                messages={chatOnlyMessages}
                actionCopy={t.review.actions}
                showWelcome={false}
                followPage={false}
              />
            )}
          </div>
        )}
    </div>
  );
}
