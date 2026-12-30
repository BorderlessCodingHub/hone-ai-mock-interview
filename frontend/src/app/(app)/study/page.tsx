"use client";

import { Suspense } from "react";

import { AppLoading } from "@/components/app/app-loading";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { AppShell } from "@/features/dashboard/app-shell";
import { StudyHubShell } from "@/features/study/study-hub-shell";

export default function StudyPage() {
  const { t } = useAppLocale();

  return (
    <AppShell noPadding={true}>
      <Suspense fallback={<AppLoading label={t.study.loadingPage} />}>
        <StudyHubShell />
      </Suspense>
    </AppShell>
  );
}
