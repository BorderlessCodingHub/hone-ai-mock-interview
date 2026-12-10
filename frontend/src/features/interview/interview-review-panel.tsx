"use client";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { ArrowRight } from "lucide-react";

import { ReviewItemsGrid } from "@/features/dashboard/review-items-grid";
import { useReviewItems } from "@/lib/query/hooks/use-review-items";
import type { ReviewGenerationStatus, SessionMessage } from "@/types/interview";
import { AppCard } from "@/components/app/app-card";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { AppErrorState } from "@/components/app/app-error-state";
import { cn } from "@/lib/utils";

import { EndedEarlyBadge, SkippedCountBadge } from "./ended-early-badge";
import type { InterviewActionsCopy } from "./interview-actions-copy";
import { markdownClassName } from "./interview-message-bubble";
import { countSkippedQuestions } from "./lib/interview-actions";

type InterviewReviewPanelProps = {
  sessionId: string;
  messages: SessionMessage[];
  reviewGenerationStatus?: ReviewGenerationStatus;
  /** The candidate ended the interview before its last question. */
  endedEarly?: boolean;
  actionCopy?: InterviewActionsCopy;
  onRetryReviewGeneration?: () => void | Promise<void>;
  isRetrying?: boolean;
};

function getClosingFeedback(messages: SessionMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "ai") {
      return messages[i].content;
    }
  }
  return null;
}

export function InterviewReviewPanel({
  sessionId,
  messages,
  reviewGenerationStatus,
  endedEarly = false,
  actionCopy: actionCopyProp,
  onRetryReviewGeneration,
  isRetrying = false,
}: InterviewReviewPanelProps) {
  const { t } = useAppLocale();
  const copy = t.interview.reviewPanel;
  const actionCopy = actionCopyProp ?? t.interview.actions;
  const skippedCount = countSkippedQuestions(messages);
  const { data, isLoading, error, refetch, isFetching } = useReviewItems();
  const sessionItems =
    data?.reviewItems.filter((item) => item.sessionId === sessionId) ?? [];
  const closingFeedback = getClosingFeedback(messages);

  const status = reviewGenerationStatus ?? "idle";
  const showPreparing = status === "pending";
  const showFailed = status === "failed";
  const showGrid = status === "ready" || status === "idle";

  return (
    <AppCard as="section" id="interview-review" className="mt-6 space-y-4 p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-ink-black">
            {copy.title}
          </h2>
          <p className="text-xs text-text-base">
            {copy.description}
          </p>
          {(endedEarly || skippedCount > 0) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {endedEarly && <EndedEarlyBadge label={actionCopy.endedEarly} />}
              {skippedCount > 0 && (
                <SkippedCountBadge
                  label={actionCopy.skippedCount(skippedCount)}
                />
              )}
            </div>
          )}
        </div>
        <Link
          href="/study"
          className="flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-jade-deep hover:bg-jade-pale focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
        >
          {copy.fullBacklog}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {closingFeedback && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-ink-black">
            {copy.generalFeedback}
          </h3>
          <div
            className={cn(
              "prose prose-sm max-w-none space-y-2 rounded-2xl bg-mist-gray px-4 py-3 text-sm leading-relaxed text-text-base [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-4 [&_:is(h1,h2,h3,h4)]:text-sm [&_:is(h1,h2,h3,h4)]:font-semibold [&_:is(h1,h2,h3,h4)]:text-ink-black",
              markdownClassName.codeOnMist,
            )}
          >
            <ReactMarkdown>{closingFeedback}</ReactMarkdown>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-ink-black">
          {copy.topicsTitle}
        </h3>
        {showPreparing && (
          <p className="text-sm text-text-base" role="status">
            {copy.preparing}
          </p>
        )}
        {showFailed && (
          // The raw generation error is internal (queue/LLM text), so the
          // user gets a friendly message and a retry instead.
          <AppErrorState
            variant="inline"
            title={copy.generationFailedTitle}
            error={null}
            fallbackMessage={copy.generationFailedMessage}
            onRetry={
              onRetryReviewGeneration
                ? () => void onRetryReviewGeneration()
                : undefined
            }
            isRetrying={isRetrying}
          />
        )}
        {showGrid && isLoading && (
          <p className="text-sm text-text-base" role="status">
            {copy.loadingTopics}
          </p>
        )}
        {showGrid && error && (
          <AppErrorState
            variant="inline"
            title={copy.topicsLoadFailedTitle}
            error={error}
            fallbackMessage={copy.topicsLoadFailedMessage}
            onRetry={() => void refetch()}
            isRetrying={isFetching}
          />
        )}
        {showGrid && !isLoading && !error && (
          <ReviewItemsGrid
            items={sessionItems}
            headingLevel={4}
            showDate={false}
          />
        )}
      </div>
    </AppCard>
  );
}
