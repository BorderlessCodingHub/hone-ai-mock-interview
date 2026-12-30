"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { AppLoading } from "@/components/app/app-loading";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";

import { useAuth } from "./session-provider";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isReady } = useAuth();
  const router = useRouter();
  const { t } = useAppLocale();

  useEffect(() => {
    if (isReady && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isReady, isAuthenticated, router]);

  if (!isReady) {
    return (
      <div className="app-canvas flex h-[var(--app-height,100dvh)] bg-paper-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        {/* The prerendered page does not know the language cookie yet, so
            the label stays for screen readers and never flips EN → PT. */}
        <AppLoading label={t.common.loading} hideLabel />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return children;
}
