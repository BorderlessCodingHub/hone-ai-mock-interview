"use client";

import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useConfirmDialog } from "@/components/providers/confirm-dialog-provider";
import { AppCard } from "@/components/app/app-card";
import {
  TranslatingBadge,
  TranslatingText,
} from "@/features/study/content-translation-ui";
import { ReviewPriorityBadge } from "@/features/study/review-priority-badge";
import { WeakAnswerEvaluationBadge } from "@/features/study/weak-answer-evaluation-badge";
import { markdownClassName } from "@/features/interview/interview-message-bubble";
import { cn } from "@/lib/utils";
import type { WeakAnswer } from "@/types/weak-answers";

type WeakAnswerCardProps = {
  item: WeakAnswer;
  onDelete?: () => void;
  /** The text is being translated: placeholder lines over it. */
  translating?: boolean;
  /** Position in the list, to stagger the translation shimmer. */
  index?: number;
};

export function WeakAnswerCard({
  item,
  onDelete,
  translating = false,
  index = 0,
}: WeakAnswerCardProps) {
  const { t } = useAppLocale();
  const confirmDialog = useConfirmDialog();

  async function handleDelete() {
    const confirmed = await confirmDialog({
      title: t.study.weakAnswer.deleteTitle,
      description: t.study.weakAnswer.deleteDescription(item.topic),
    });
    if (confirmed) onDelete?.();
  }

  return (
    <AppCard
      as="li"
      aria-busy={translating || undefined}
      className="space-y-4 p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <ReviewPriorityBadge priority={item.priority} />
        <WeakAnswerEvaluationBadge evaluation={item.evaluation} />
        {translating ? (
          <TranslatingBadge />
        ) : (
          <span className="text-xs font-medium text-text-base">
            {item.topic}
          </span>
        )}
      </div>

      <TranslatingText
        translating={translating}
        index={index}
        className="space-y-3 text-sm"
      >
        <div>
          <p className="text-xs font-semibold tracking-wide text-text-base uppercase">
            {t.study.weakAnswer.question}
          </p>
          <p className="mt-1 leading-relaxed text-ink-black">{item.question}</p>
        </div>

        <div>
          <p className="text-xs font-semibold tracking-wide text-text-base uppercase">
            {t.study.weakAnswer.yourAnswer}
          </p>
          {/* Rendered like the chat bubble it came from, so a code answer
              keeps its block and indentation. */}
          <div
            className={cn(
              "mt-1 space-y-2 leading-relaxed text-text-base [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4",
              markdownClassName.codeOnMist,
              "[&_code]:bg-mist-gray",
            )}
          >
            <ReactMarkdown remarkPlugins={[remarkBreaks]}>
              {item.userAnswer}
            </ReactMarkdown>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold tracking-wide text-text-base uppercase">
            {t.study.weakAnswer.feedback}
          </p>
          <p className="mt-1 leading-relaxed text-text-base">{item.feedback}</p>
        </div>
      </TranslatingText>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleDelete}
          disabled={!onDelete}
          className="min-h-11 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 rounded-full px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
        >
          {t.common.delete}
        </button>
      </div>
    </AppCard>
  );
}
