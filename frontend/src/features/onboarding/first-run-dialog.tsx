"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import { theme } from "./first-run-theme";

/**
 * Full-screen dialog for the first-run flow and the tour stories: covers
 * the app shell (made inert, page scroll locked) and respects the safe
 * areas.
 */
export function FirstRunDialog({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    shell?.setAttribute("inert", "");
    shell?.setAttribute("aria-hidden", "true");
    root.style.overflow = "hidden";
    return () => {
      shell?.removeAttribute("inert");
      shell?.removeAttribute("aria-hidden");
      root.style.overflow = previousOverflow;
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className={cn(
        "manrope fixed inset-x-0 top-0 z-[70] flex h-[var(--app-height,100dvh)] flex-col overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]",
        theme.surface,
      )}
    >
      {children}
    </div>,
    document.body,
  );
}
