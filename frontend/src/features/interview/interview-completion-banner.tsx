import { CheckCircle2 } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { SessionFeedbackSummary } from "@/types/interview";

import { InterviewFeedbackWidget } from "./interview-feedback-widget";

type InterviewCompletionBannerProps = {
  sessionId: string;
  /** The user's saved rating; `null` when not rated yet. */
  feedback: SessionFeedbackSummary | null | undefined;
  onViewReview?: () => void;
  /** Overrides "Interview completed" (e.g. for an interview ended early). */
  title?: string;
};

export function InterviewCompletionBanner({
  sessionId,
  feedback,
  onViewReview,
  title,
}: InterviewCompletionBannerProps) {
  const { t } = useAppLocale();
  const copy = t.interview.completion;
  return (
    <div className="flex items-start gap-2 rounded-2xl bg-jade-pale px-3 py-2">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-jade-deep" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-medium text-ink-black">
            {title ?? copy.title}
          </p>
          {onViewReview && (
            <button
              type="button"
              onClick={onViewReview}
              className="-my-3 cursor-pointer rounded-sm py-3 text-xs font-semibold text-jade-deep underline underline-offset-4 md:my-0 md:py-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
            >
              {copy.jumpToReview}
            </button>
          )}
        </div>
        <p className="mt-0.5 hidden text-xs leading-4 text-text-base sm:block">
          {copy.hint}
        </p>
        <InterviewFeedbackWidget
          key={feedback?.updatedAt ?? "unrated"}
          sessionId={sessionId}
          feedback={feedback}
        />
      </div>
    </div>
  );
}
