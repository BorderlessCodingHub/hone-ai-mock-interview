"use client";

import Link from "next/link";
import { ArrowRight, LineChart } from "lucide-react";

import { AppEmptyState } from "@/components/app/app-empty-state";
import {
  EmptyStatePreview,
  GhostBars,
  GhostProgress,
} from "@/components/app/empty-state-preview";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";

/**
 * Before the first interview: one labeled sketch of the study progress and
 * practice rhythm cards, saying what will fill them. The next step card
 * already holds the main button, so this action is a quieter link.
 */
export function DashboardProgressPreview() {
  const { t } = useAppLocale();
  const copy = t.dashboard.progress;

  return (
    <section
      aria-label={copy.ariaLabel}
      data-testid="dashboard-progress-preview"
      className="landing-mist-card p-0!"
    >
      <AppEmptyState
        headingLevel={2}
        icon={<LineChart className="h-5 w-5" strokeWidth={1.8} />}
        title={copy.preview.title}
        description={copy.preview.description}
        preview={
          <div className="grid gap-2.5 sm:grid-cols-2">
            <EmptyStatePreview
              label={`${t.common.emptyPreview} · ${copy.study.title}`}
            >
              <GhostProgress />
            </EmptyStatePreview>
            <EmptyStatePreview
              label={`${t.common.emptyPreview} · ${copy.rhythm.title}`}
            >
              <GhostBars className="h-12" />
            </EmptyStatePreview>
          </div>
        }
        action={
          <Link
            href="/practice"
            className="manrope flex min-h-11 items-center gap-1.5 text-sm font-medium text-jade-deep underline-offset-4 transition-colors hover:text-ink-black hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep motion-reduce:transition-none"
          >
            {copy.preview.action}
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        }
        previewClassName="max-w-xl"
        className="px-5 sm:px-8"
      />
    </section>
  );
}
