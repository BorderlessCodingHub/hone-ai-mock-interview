"use client";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";
import type { AnswerEvaluation } from "@/types/weak-answers";

const EVALUATION_STYLES: Record<AnswerEvaluation, string> = {
  incorrect: "bg-red-100 text-red-700",
  incomplete: "bg-amber-100 text-amber-700",
  insufficient: "bg-jade-pale text-jade-deep",
  satisfactory: "bg-mist-gray text-text-base",
};

type WeakAnswerEvaluationBadgeProps = {
  evaluation: AnswerEvaluation;
  className?: string;
};

export function WeakAnswerEvaluationBadge({
  evaluation,
  className,
}: WeakAnswerEvaluationBadgeProps) {
  const { t } = useAppLocale();

  return (
    <span
      className={cn(
        "inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold",
        EVALUATION_STYLES[evaluation],
        className,
      )}
    >
      {t.study.evaluation[evaluation]}
    </span>
  );
}
