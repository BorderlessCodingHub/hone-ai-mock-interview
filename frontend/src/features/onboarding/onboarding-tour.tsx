"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { trackEvent } from "@/lib/analytics";

import { FirstRunDialog } from "./first-run-dialog";
import { TourStories } from "./tour-stories";
import type { useOnboardingTutorial } from "./use-onboarding-tutorial";

/**
 * The dashboard tour, played as stories. FirstRunGate mounts it once the
 * first-run flow is closed and the dashboard has loaded, and owns the
 * tutorial state: finishing or closing it records the tour as done, and
 * How to use (`?tour=1`) plays it again.
 */
export function OnboardingTour({
  shouldRun,
  complete,
}: Pick<ReturnType<typeof useOnboardingTutorial>, "shouldRun" | "complete">) {
  const { t } = useAppLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const manualTrigger = searchParams.get("tour") === "1";
  const [closed, setClosed] = useState(false);

  function finish(status: "finished" | "skipped") {
    trackEvent({ name: "onboarding_completed", properties: { status } });
    complete();
    setClosed(true);
    if (manualTrigger) {
      router.replace("/dashboard", { scroll: false });
    }
  }

  if (closed || !(shouldRun || manualTrigger)) return null;

  return (
    <FirstRunDialog label={t.onboarding.tour.label}>
      <TourStories
        onDone={() => finish("finished")}
        onClose={() => finish("skipped")}
      />
    </FirstRunDialog>
  );
}
