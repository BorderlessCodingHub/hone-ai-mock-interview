"use client";

import { use } from "react";

import { AppShell } from "@/features/dashboard/app-shell";
import { StudyRoadmapPage } from "@/features/study/roadmap/study-roadmap";

export default function StudyTopicPage({
  params,
}: {
  params: Promise<{ itemId: string }>;
}) {
  const { itemId } = use(params);

  return (
    <AppShell>
      <StudyRoadmapPage itemId={itemId} />
    </AppShell>
  );
}
