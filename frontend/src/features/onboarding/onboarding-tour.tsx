"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  EVENTS,
  Joyride,
  STATUS,
  type EventData,
  type Step,
} from "react-joyride";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type { AppMessages } from "@/features/app-locale/messages";
import { trackEvent } from "@/lib/analytics";

import type { useOnboardingTutorial } from "./use-onboarding-tutorial";

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 767px)").matches;
}

/**
 * Tour steps in the app language. Below md the sidebar lives in a closed
 * drawer, so its links have no box and Joyride would wait on them forever
 * (spinner over a dimmed page). Phones get one step on the bottom tab bar
 * instead of the four sidebar steps.
 */
function buildSteps(t: AppMessages, isMobile: boolean): Step[] {
  const copy = t.onboarding.steps;
  const nav = t.shell.nav;

  const intro: Step[] = [
    {
      target: "body",
      placement: "center",
      title: copy.welcome.title,
      content: copy.welcome.content,
    },
    {
      target: '[data-tour="tour-start-practice"]',
      title: copy.startPractice.title,
      content: copy.startPractice.content,
    },
    {
      target: '[data-tour="tour-stats"]',
      title: copy.stats.title,
      content: copy.stats.content,
    },
    {
      target: '[data-tour="tour-review-items"]',
      title: copy.reviewItems.title,
      content: copy.reviewItems.content,
    },
    {
      target: '[data-tour="tour-sessions"]',
      title: copy.sessions.title,
      content: copy.sessions.content,
    },
  ];

  const navigation: Step[] = isMobile
    ? [
        {
          target: '[data-tour="tour-mobile-menu"]',
          title: copy.mobileNav.title,
          content: copy.mobileNav.content,
        },
      ]
    : [
        {
          target: '[data-tour="tour-nav-practice"]',
          title: nav.practice,
          content: copy.navPractice,
        },
        {
          target: '[data-tour="tour-nav-feedback"]',
          title: nav.feedback,
          content: copy.navFeedback,
        },
        {
          target: '[data-tour="tour-nav-study"]',
          title: nav.study,
          content: copy.navStudy,
        },
        {
          target: '[data-tour="tour-nav-resumes"]',
          title: nav.resumes,
          content: copy.navResumes,
        },
      ];

  return [
    ...intro,
    ...navigation,
    {
      target: "body",
      placement: "center",
      title: copy.done.title,
      content: copy.done.content,
    },
  ];
}

/**
 * The guided dashboard tour. FirstRunGate mounts it once the first-run flow
 * is closed and the dashboard has loaded, and owns the tutorial state.
 */
export function OnboardingTour({
  shouldRun,
  complete,
}: Pick<ReturnType<typeof useOnboardingTutorial>, "shouldRun" | "complete">) {
  const { t } = useAppLocale();
  const [isMobile] = useState(isMobileViewport);
  const steps = useMemo(() => buildSteps(t, isMobile), [t, isMobile]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const manualTrigger = searchParams.get("tour") === "1";

  function handleEvent(data: EventData) {
    if (
      data.type === EVENTS.TOUR_END &&
      (data.status === STATUS.FINISHED || data.status === STATUS.SKIPPED)
    ) {
      trackEvent({
        name: "onboarding_completed",
        properties: {
          status: data.status === STATUS.FINISHED ? "finished" : "skipped",
        },
      });
      complete();
      if (manualTrigger) {
        router.replace("/dashboard", { scroll: false });
      }
    }
  }

  return (
    <Joyride
      run={shouldRun || manualTrigger}
      steps={steps}
      continuous
      scrollToFirstStep
      onEvent={handleEvent}
      locale={t.onboarding.buttons}
      options={{
        primaryColor: "var(--color-jade-deep)",
        textColor: "var(--color-ink-black)",
        backgroundColor: "var(--color-paper-white)",
        arrowColor: "var(--color-paper-white)",
        overlayColor: "rgba(23, 25, 28, 0.55)",
        zIndex: 10000,
        spotlightRadius: 16,
        width: "min(380px, calc(100vw - 32px))",
        buttons: ["back", "primary", "skip"],
        skipBeacon: true,
        showProgress: true,
      }}
      styles={{
        tooltip: {
          borderRadius: "var(--radius-elevatedcards)",
          boxShadow: "var(--shadow-subtle-3)",
          fontFamily: "var(--font-manrope), system-ui, sans-serif",
        },
        tooltipContainer: {
          textAlign: "left",
          padding: "22px 24px 18px",
        },
        tooltipTitle: {
          fontFamily: "var(--font-instrument-serif), Georgia, serif",
          fontSize: "1.375rem",
          fontWeight: 400,
          lineHeight: 1.2,
          color: "var(--color-ink-black)",
          marginBottom: 8,
        },
        tooltipContent: {
          padding: 0,
          fontSize: "0.875rem",
          lineHeight: 1.6,
          color: "var(--text-base)",
        },
        tooltipFooter: {
          marginTop: 20,
        },
        buttonPrimary: {
          borderRadius: "var(--radius-buttons)",
          padding: "12px 20px",
          fontSize: "0.875rem",
          fontWeight: 500,
          fontFamily: "var(--font-manrope), system-ui, sans-serif",
        },
        buttonBack: {
          borderRadius: "var(--radius-buttons)",
          padding: "12px 14px",
          fontSize: "0.875rem",
          fontFamily: "var(--font-manrope), system-ui, sans-serif",
          color: "var(--color-jade-deep)",
        },
        buttonSkip: {
          fontSize: "0.8125rem",
          fontFamily: "var(--font-manrope), system-ui, sans-serif",
          color: "var(--text-base)",
        },
      }}
    />
  );
}
