"use client";

import { AppShell } from "@/features/dashboard/app-shell";
import { FlashcardsReview } from "@/features/study/flashcards/flashcards-review";

export default function FlashcardsPage() {
  return (
    <AppShell>
      <FlashcardsReview />
    </AppShell>
  );
}
