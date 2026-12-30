"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { isSessionPath } from "@/features/pwa/update-prompt";
import { useOnlineStatus } from "@/lib/use-online-status";

import { AppSidebar } from "./app-sidebar";
import { AppTabBar } from "./app-tab-bar";
import { LayoutDebugOverlay } from "./layout-debug-overlay";
import { useVisualViewportHeight } from "./use-visual-viewport-height";

export function AppShell({
  children,
  header,
  noPadding = false,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  noPadding?: boolean;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const wasSidebarOpen = useRef(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  const pathname = usePathname();
  const { t } = useAppLocale();
  const online = useOnlineStatus();
  // Interview and study sessions show their own offline notice in the composer.
  const showOfflineBanner = !online && !isSessionPath(pathname);

  useVisualViewportHeight();

  useEffect(() => {
    if (wasSidebarOpen.current && !sidebarOpen) {
      menuButtonRef.current?.focus();
    }

    wasSidebarOpen.current = sidebarOpen;
  }, [sidebarOpen]);

  useEffect(() => {
    const desktopMedia = window.matchMedia("(min-width: 768px)");
    const closeAtDesktop = () => {
      if (desktopMedia.matches) {
        setSidebarOpen(false);
      }
    };

    desktopMedia.addEventListener("change", closeAtDesktop);
    return () => desktopMedia.removeEventListener("change", closeAtDesktop);
  }, []);

  // Safe-area insets keep content clear of notches and the home indicator
  // when the app runs edge-to-edge (viewport-fit=cover / standalone PWA).
  // They resolve to 0 everywhere else. `--app-height` / `--app-offset-top`
  // are only set while an iOS keyboard is open (use-visual-viewport-height);
  // `relative` + `top` (not a transform) keeps the fixed drawer anchored to
  // the viewport.
  // `data-document-scroll`: on phones in a browser tab every page lets the
  // document scroll, so mobile browsers can collapse their toolbars. The
  // overrides live in index.css (the shell) and in the `doc-scroll:`
  // variant (full-bleed panes, chat headers and composers); desktop and the
  // installed PWA keep this locked, inner-scrolling layout.
  return (
    <div
      data-tab-bar=""
      data-document-scroll=""
      className="app-shell app-canvas manrope relative top-[var(--app-offset-top,0px)] flex h-[var(--app-height,100dvh)] min-h-0 overflow-hidden bg-paper-white pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-ink-black md:pt-[env(safe-area-inset-top)]"
    >
      <AppSidebar isOpen={sidebarOpen} onClose={closeSidebar} />
      {/* ?debug=layout: on-device viewport / keyboard readout. */}
      <LayoutDebugOverlay />

      <div
        className="app-shell-column relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        aria-hidden={sidebarOpen || undefined}
        inert={sidebarOpen || undefined}
      >
        {/* Mobile top bar: compact, like a native app's navigation bar.
            Navigation itself lives in the bottom tab bar. */}
        <div className="app-top-bar box-content flex h-12 shrink-0 items-center border-b border-border-hairline bg-paper-white px-4 pt-[env(safe-area-inset-top)] sm:px-6 md:hidden">
          <p className="instrument-serif text-2xl leading-none font-normal tracking-tight text-ink-black">
            Hone
          </p>
        </div>

        {showOfflineBanner && (
          <div
            role="status"
            className="shrink-0 bg-ink-black px-4 py-1.5 text-center text-xs font-medium text-paper-white sm:px-6"
          >
            {t.common.offlineBanner}
          </div>
        )}

        {header}
        {/* `relative` makes main the containing block for absolutely
            positioned content (e.g. sr-only captions). Without it they escape
            the shell's overflow clip and stretch the document, letting the
            page scroll past the shell into blank space. */}
        <main
          data-full-bleed={noPadding ? "" : undefined}
          className={`app-shell-main relative min-h-0 flex-1 bg-paper-white ${
            noPadding
              ? "flex flex-col overflow-hidden supports-[overflow:clip]:overflow-clip pb-[calc(var(--app-safe-bottom)+var(--app-tab-bar-space,0px))] *:min-h-0 *:flex-1"
              : "overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(1.25rem+var(--app-safe-bottom)+var(--app-tab-bar-space,0px))] sm:px-6 md:px-10 md:pt-8 md:pb-[calc(2rem+var(--app-safe-bottom))]"
          }`}
        >
          {children}
        </main>

        <AppTabBar
          onOpenMore={() => setSidebarOpen(true)}
          isMoreOpen={sidebarOpen}
          moreButtonRef={menuButtonRef}
        />
      </div>
    </div>
  );
}
