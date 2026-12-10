import { Clock, Dumbbell, ListChecks, Award } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatNumber } from "@/features/app-locale/lib/format";
import type { InterviewLevel } from "@/types/interview";

type DashboardStatsProps = {
  completedCount: number;
  activeCount: number;
  reviewItemsCount: number;
  highestLevel: InterviewLevel | null;
};

const CARDS = [
  { key: "completed", icon: Clock },
  { key: "active", icon: Dumbbell },
  { key: "review", icon: ListChecks },
  { key: "level", icon: Award },
] as const;

export function DashboardStats({
  completedCount,
  activeCount,
  reviewItemsCount,
  highestLevel,
}: DashboardStatsProps) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.stats;
  const values: Record<string, string> = {
    completed: formatNumber(locale, completedCount),
    active: formatNumber(locale, activeCount),
    review: formatNumber(locale, reviewItemsCount),
    level: highestLevel ? t.dashboard.levels[highestLevel] : "—",
  };

  return (
    <ul
      aria-label={copy.ariaLabel}
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {CARDS.map(({ key, icon: Icon }) => (
        <li
          key={key}
          className="landing-mist-card flex min-w-0 flex-col gap-3 p-4! sm:p-5!"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="landing-tag pt-1 text-text-base!">{copy[key].label}</p>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-jade-mist sm:size-10">
              <Icon
                aria-hidden="true"
                className="h-4 w-4 text-jade-deep"
                strokeWidth={1.8}
              />
            </div>
          </div>
          <div className="mt-auto min-w-0">
            <p className="manrope truncate text-2xl font-medium leading-none text-ink-black">
              {values[key]}
            </p>
            <p className="manrope mt-2 text-xs leading-relaxed text-text-base">
              {copy[key].sub}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
