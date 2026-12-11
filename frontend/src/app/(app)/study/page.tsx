"use client";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { AppShell } from "@/features/dashboard/app-shell";
import { StudyHubShell } from "@/features/study/study-hub-shell";

export default function StudyPage() {
  const { t } = useAppLocale();

  return (
    <AppShell noPadding={true}>
      <Suspense
        fallback={
          <div className="flex h-dvh items-center justify-center gap-2 doc-scroll:h-auto">
            <Loader2 className="h-6 w-6 animate-spin text-jade-deep" />
            <span className="text-sm text-text-base">{t.study.loadingPage}</span>
          </div>
        }
      >
        <StudyHubShell />
      </Suspense>
    </AppShell>
  );
}
