"use client";

import { BookOpen, FileUp, MessageSquare } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";

const STEPS = [
  { key: "resume", icon: FileUp },
  { key: "interview", icon: MessageSquare },
  { key: "study", icon: BookOpen },
] as const;

/** Three-step "how it works" for a user with no interviews yet. */
export function DashboardExplainer() {
  const { t } = useAppLocale();
  const copy = t.dashboard.explainer;

  return (
    <section
      aria-labelledby="dashboard-explainer-title"
      data-testid="dashboard-explainer"
      className="space-y-4"
    >
      <h2
        id="dashboard-explainer-title"
        className="instrument-serif text-2xl leading-tight text-ink-black"
      >
        {copy.title}
      </h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {STEPS.map(({ key, icon: Icon }, index) => (
          <li
            key={key}
            className="landing-mist-card flex min-w-0 gap-3 p-4! sm:p-5! md:flex-col"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-jade-mist">
              <Icon
                aria-hidden="true"
                className="h-4 w-4 text-jade-deep"
                strokeWidth={1.8}
              />
            </div>
            <div className="manrope min-w-0 space-y-1">
              <h3 className="text-sm font-semibold text-ink-black">
                <span className="text-jade-deep">{index + 1}. </span>
                {copy.steps[key].title}
              </h3>
              <p className="text-xs leading-relaxed text-text-base">
                {copy.steps[key].description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
