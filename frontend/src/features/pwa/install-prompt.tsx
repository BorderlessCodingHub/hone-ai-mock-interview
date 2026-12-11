"use client";

import { EllipsisVertical, Share, SquarePlus, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Surface } from "@/components/ui/surface";
import { ComingSoonBadge } from "@/components/coming-soon-badge";
import { ComingSoonDialog } from "@/components/coming-soon-dialog";
import {
  SiteLocaleProvider,
  useSiteLocale,
} from "@/features/site-locale/site-locale-provider";

import {
  getInstallBannerVariant,
  type InstallBannerVariant,
} from "./pwa-install-store";
import { usePwaInstall } from "./use-pwa-install";

const BASE_PATH = process.env.__NEXT_ROUTER_BASEPATH ?? "";
// Prefixed: localStorage is shared with every app on the Labs origin.
const DISMISSED_KEY = "hone-pwa-install-dismissed-at";
// A dismissal quiets the banner for a week, not a month: installing is the
// only way to get a true full-screen Hone on iPhone, so it comes back now
// and then, but never on every visit.
const DISMISS_FOR_MS = 7 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 3000;
// Only on the logged-in home: never over an interview/study session, nor on
// the public landing or /login, and not on /download, which renders its own
// install UI.
const ALLOWED_PATHS = new Set(["/dashboard"]);

function wasDismissedRecently() {
  try {
    const value = Number(window.localStorage.getItem(DISMISSED_KEY));
    return Number.isFinite(value) && Date.now() - value < DISMISS_FOR_MS;
  } catch {
    return false;
  }
}

function rememberDismissal() {
  try {
    window.localStorage.setItem(DISMISSED_KEY, String(Date.now()));
  } catch {
    // Storage blocked (private mode): the banner just comes back next visit.
  }
}

/**
 * Small dismissible install banner: an install button on Chromium
 * (Android/desktop), "Add to Home Screen" steps on iOS (Safari and Chrome)
 * and on Android browsers without the install event.
 */
export function InstallPrompt() {
  const pathname = usePathname();
  const install = usePwaInstall();
  const variant = getInstallBannerVariant(install);
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!wasDismissedRecently()) setReady(true);
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!ready || closed || !variant) return null;
  if (!ALLOWED_PATHS.has(pathname)) return null;

  const dismiss = () => {
    rememberDismissal();
    setClosed(true);
  };

  const banner = <InstallBanner variant={variant} onDismiss={dismiss} />;

  // Rendered by the root layout, outside the app/site locale providers. The
  // banner mounts after hydration, so this provider reads the shared locale
  // cookie directly: the logged-in app (/dashboard) gets
  // the language the user picked (`initialLocale` is never rendered).
  return <SiteLocaleProvider initialLocale="en">{banner}</SiteLocaleProvider>;
}

function InstallBanner({
  variant,
  onDismiss,
}: {
  variant: InstallBannerVariant;
  onDismiss: () => void;
}) {
  const { t } = useSiteLocale();
  const copy = t.installBanner;
  const canPrompt = variant === "prompt";
  const [comingSoonOpen, setComingSoonOpen] = useState(false);

  return (
    <div
      role="region"
      aria-label={copy.title}
      className="pwa-install-banner fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 animate-in fade-in slide-in-from-bottom-4 duration-300 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[22rem]"
    >
      <Surface
        variant="elevated"
        padding="sm"
        radius="md"
        className="flex items-start gap-3"
      >
        <Image
          src={`${BASE_PATH}/icons/icon-192.png`}
          alt=""
          width={44}
          height={44}
          unoptimized
          className="size-11 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-semibold text-text-strong">
            {copy.title}
            {/* The iOS steps below already install the app, so "coming
                soon" only applies to the gated one-tap install. */}
            {canPrompt && <ComingSoonBadge />}
          </p>
          {canPrompt ? (
            <>
              <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
                {copy.body}
              </p>
              {/* The app is still in development: show the coming-soon dialog
                  instead of the native prompt (usePwaInstall().promptInstall
                  stays available to re-enable this at launch). */}
              <Button
                size="sm"
                className="mt-3"
                aria-haspopup="dialog"
                onClick={() => setComingSoonOpen(true)}
              >
                {copy.installApp}
              </Button>
              <ComingSoonDialog
                open={comingSoonOpen}
                onOpenChange={setComingSoonOpen}
              />
            </>
          ) : variant === "android" ? (
            <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
              {copy.androidOpen}{" "}
              <EllipsisVertical
                aria-label={copy.androidMenu}
                className="inline size-3.5 -translate-y-px text-text-strong"
              />{" "}
              {copy.androidThen}{" "}
              <span className="whitespace-nowrap font-medium text-text-strong">
                {copy.androidAddToHomeScreen}
              </span>
              .
            </p>
          ) : (
            <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
              {copy.iosTap}{" "}
              <Share
                aria-label={copy.iosShare}
                className="inline size-3.5 -translate-y-px text-text-strong"
              />{" "}
              {variant === "ios-chrome" ? copy.iosChromeThen : copy.iosThen}{" "}
              <span className="whitespace-nowrap font-medium text-text-strong">
                {copy.iosAddToHomeScreen}{" "}
                <SquarePlus
                  aria-hidden="true"
                  className="inline size-3.5 -translate-y-px"
                />
              </span>
              .
            </p>
          )}
        </div>
        <IconButton
          variant="ghost"
          size="icon-sm"
          aria-label={copy.dismiss}
          className="-mr-1 -mt-1"
          onClick={onDismiss}
        >
          <X />
        </IconButton>
      </Surface>
    </div>
  );
}
