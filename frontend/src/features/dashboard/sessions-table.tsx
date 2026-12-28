import Link from "next/link";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatDate } from "@/features/app-locale/lib/format";
import { EndedEarlyBadge } from "@/features/interview/ended-early-badge";
import { toDisplayTurns } from "@/features/interview/lib/display-turns";
import type { SessionSummary } from "@/types/interview";
import { AppCard } from "@/components/app/app-card";
import {
  AppEmptyState,
  appEmptyStateActionClass,
} from "@/components/app/app-empty-state";
import {
  EmptyStatePreview,
  GhostRows,
} from "@/components/app/empty-state-preview";

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

/** "Finished" / "Active", or the Ended early badge. */
function SessionStatus({ session }: { session: SessionSummary }) {
  const { t } = useAppLocale();
  if (session.isFinished && session.endedEarly) return <EndedEarlyBadge />;
  return (
    <>
      {session.isFinished
        ? t.dashboard.sessions.finished
        : t.dashboard.sessions.active}
    </>
  );
}

export function SessionsTable({ sessions }: { sessions: SessionSummary[] }) {
  const { t, locale } = useAppLocale();
  const copy = t.dashboard.sessions;
  if (sessions.length === 0) {
    return (
      <AppCard>
        <AppEmptyState
          headingLevel={3}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          preview={
            <EmptyStatePreview label={t.common.emptyPreview}>
              <GhostRows />
            </EmptyStatePreview>
          }
          action={
            <Link href="/practice" className={appEmptyStateActionClass}>
              {copy.startPractice}
            </Link>
          }
        />
      </AppCard>
    );
  }

  return (
    <>
      {/* Phones: stacked cards instead of a sideways-scrolling table. */}
      <ul
        aria-label={copy.listLabel}
        className="landing-artifact divide-y divide-border-hairline overflow-hidden p-0! md:hidden"
      >
        {sessions.map((session) => {
          const display = toDisplayTurns(session.turnCount, session.maxTurns);

          return (
            <li
              key={session.id}
              className="manrope flex items-center gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-jade-pale px-2.5 py-1 text-[11px] font-medium text-jade-deep">
                    {t.dashboard.levels[session.level]}
                  </span>
                  <span className="text-xs text-text-base">
                    <SessionStatus session={session} />
                  </span>
                </div>
                <p className="text-xs text-text-base">
                  {formatDate(locale, session.createdAt, DATE_OPTIONS)}
                  <span aria-hidden="true"> · </span>
                  <span className="font-medium text-ink-black">
                    {display.turnCount} / {display.maxTurns}
                  </span>{" "}
                  {copy.turns}
                </p>
              </div>
              <Link
                href={`/interview/${session.id}`}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border-hairline px-4 text-xs font-medium whitespace-nowrap text-jade-deep transition-colors hover:bg-mist-gray focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
              >
                {session.isFinished ? copy.viewHistory : copy.continue}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="landing-artifact hidden overflow-hidden p-0! md:block">
        <div className="overflow-x-auto">
          <table className="manrope w-full min-w-[680px] text-sm">
            <caption className="sr-only">{copy.listLabel}</caption>
            <thead>
              <tr className="border-b border-border-hairline bg-fog-white">
                {(
                  ["date", "level", "progress", "status", "action"] as const
                ).map((col) => (
                  <th
                    key={col}
                    scope="col"
                    className="landing-tag whitespace-nowrap px-5 py-3 text-left font-normal text-text-base!"
                  >
                    {copy.columns[col]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => {
                const display = toDisplayTurns(
                  session.turnCount,
                  session.maxTurns,
                );

                return (
                  <tr
                    key={session.id}
                    className="border-b border-border-hairline transition-colors last:border-0 hover:bg-fog-white"
                  >
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-text-base">
                      {formatDate(locale, session.createdAt, DATE_OPTIONS)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-jade-pale px-2.5 py-1 text-[11px] font-medium text-jade-deep">
                        {t.dashboard.levels[session.level]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-medium text-ink-black">
                      {display.turnCount} / {display.maxTurns}
                    </td>
                    <td className="px-5 py-4 text-xs text-text-base">
                      <SessionStatus session={session} />
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/interview/${session.id}`}
                        className="whitespace-nowrap text-xs font-medium text-jade-deep underline-offset-4 transition-colors hover:text-ink-black hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep"
                      >
                        {session.isFinished ? copy.viewHistory : copy.continue}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
