"use client";

import type { KeyboardEvent } from "react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

const TABS = ["active", "learned", "insufficient"] as const;

export type StudyTab = (typeof TABS)[number];

export const getStudyTabId = (tab: StudyTab) => `study-tab-${tab}`;
export const getStudyPanelId = (tab: StudyTab) => `study-panel-${tab}`;

export type StudyTabsProps = {
  activeTab: StudyTab;
  onTabChange: (tab: StudyTab) => void;
};

export function StudyTabs({ activeTab, onTabChange }: StudyTabsProps) {
  const { t } = useAppLocale();

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    onTabChange(nextTab);
    document.getElementById(getStudyTabId(nextTab))?.focus();
  }

  return (
    <div
      className="flex flex-wrap items-center gap-x-5 border-b border-border-hairline sm:gap-x-6"
      role="tablist"
      aria-label={t.study.tabs.ariaLabel}
    >
      {TABS.map((tab, index) => (
        <button
          key={tab}
          id={getStudyTabId(tab)}
          type="button"
          role="tab"
          aria-selected={activeTab === tab}
          aria-controls={getStudyPanelId(tab)}
          tabIndex={activeTab === tab ? 0 : -1}
          onClick={() => onTabChange(tab)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          className={cn(
            "min-h-11 shrink-0 cursor-pointer border-b-2 pb-3 text-sm whitespace-nowrap transition-colors md:min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
            activeTab === tab
              ? "border-jade-deep font-semibold text-jade-deep"
              : "border-transparent text-text-base hover:text-ink-black",
          )}
        >
          {t.study.tabs[tab]}
        </button>
      ))}
    </div>
  );
}
