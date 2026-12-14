"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useOfflineLock } from "@/lib/use-offline-lock";

type StudySelectionBarProps = {
  selectedCount: number;
  onStart: () => void;
  isStarting?: boolean;
  quotaExhausted?: boolean;
  /** Session-quota notice: beside Start while there is room, above the row at the limit. */
  quotaHint?: ReactNode;
  /** Id of the notice at the limit, read with the disabled Start button. */
  quotaNoticeId?: string;
};

export function StudySelectionBar({
  selectedCount,
  onStart,
  isStarting = false,
  quotaExhausted = false,
  quotaHint,
  quotaNoticeId,
}: StudySelectionBarProps) {
  const { t } = useAppLocale();
  const { offline, hint: offlineHint } = useOfflineLock();
  const isDisabled =
    selectedCount === 0 || isStarting || quotaExhausted || offline;
  // On phones the bar shares the screen with the tab bar; until something is
  // selected it only says "0 selected", so it stays out of the way.
  const hideOnPhone = selectedCount === 0 && !quotaExhausted;

  // The scroll container has py-4 / sm:py-6 / md:py-8, and sticky offsets
  // are measured inside that padding; the negative bottom pins the bar to the
  // real edge. --app-safe-bottom is 0 above the phone tab bar (which already
  // clears the home indicator) and the inset itself everywhere else.
  // When the document scrolls instead (phone browser tab), the bar rests on
  // the fixed tab bar (--app-sticky-bottom).
  return (
    <div
      data-tab-bar-rest={hideOnPhone ? undefined : ""}
      className={`sticky -bottom-4 z-10 -mx-4 border-t border-border-hairline bg-paper-white px-4 py-2 pb-[max(0.5rem,var(--app-safe-bottom))] sm:-bottom-6 sm:-mx-6 sm:px-6 md:-bottom-8 md:-mx-10 md:px-10 md:py-3 md:pb-[max(0.75rem,var(--app-safe-bottom))] doc-scroll:bottom-(--app-sticky-bottom) ${hideOnPhone ? "max-md:hidden" : ""}`}
    >
      {quotaExhausted && quotaHint && (
        <div className="mx-auto mb-2 max-w-xl sm:mr-0">{quotaHint}</div>
      )}
      <div className="flex items-end justify-between gap-4">
        <p className="text-sm text-text-base">
          {t.study.selection.selected(selectedCount)}
        </p>
        <div className="flex flex-col items-end gap-1.5">
          {!quotaExhausted && quotaHint}
          <button
            type="button"
            onClick={onStart}
            disabled={isDisabled}
            title={offlineHint}
            aria-describedby={quotaExhausted ? quotaNoticeId : undefined}
            aria-busy={isStarting}
            className="flex min-w-[5.5rem] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-jade-deep px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-black disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            {isStarting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t.study.selection.starting}
              </>
            ) : (
              t.study.selection.start
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
