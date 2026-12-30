"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

import { AppLoading } from "@/components/app/app-loading";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";

export default function InterviewPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const router = useRouter();
  const { t } = useAppLocale();

  useEffect(() => {
    router.replace(`/practice?sessionId=${sessionId}`);
  }, [sessionId, router]);

  return (
    <div className="flex h-[var(--app-height,100dvh)] bg-paper-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <AppLoading label={t.interview.redirecting} />
    </div>
  );
}
