"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  LayoutDashboard,
  Dumbbell,
  MessageSquare,
  LogOut,
  FileText,
  User,
  HelpCircle,
  Target,
  Smartphone,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { AppLocaleSwitcher } from "@/features/app-locale/app-locale-switcher";
import { useAuth } from "@/features/auth/session-provider";
import { usePwaInstall } from "@/features/pwa/use-pwa-install";
import { ComingSoonBadge } from "@/components/coming-soon-badge";

const NAV_ITEMS = [
  { icon: LayoutDashboard, labelKey: "dashboard", href: "/dashboard", tour: undefined },
  { icon: Dumbbell, labelKey: "practice", href: "/practice", tour: "tour-nav-practice" },
  { icon: MessageSquare, labelKey: "feedback", href: "/feedback", tour: "tour-nav-feedback" },
  { icon: BookOpen, labelKey: "study", href: "/study", tour: "tour-nav-study" },
  { icon: FileText, labelKey: "resumes", href: "/resumes", tour: "tour-nav-resumes" },
  { icon: User, labelKey: "profile", href: "/profile", tour: undefined },
  { icon: Target, labelKey: "howToDoWell", href: "/how-to-do-well", tour: undefined },
  { icon: HelpCircle, labelKey: "howToUse", href: "/dashboard?tour=1", tour: undefined },
] as const;

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/study") {
    return (
      pathname === "/study" ||
      pathname.startsWith("/study/") ||
      pathname === "/review-session" ||
      pathname.startsWith("/review-session/")
    );
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Matches the drawer's `data-closed` duration below. */
const DRAWER_CLOSE_MS = 200;

type AppSidebarProps = {
  isOpen?: boolean;
  onClose?: () => void;
};

export function AppSidebar({ isOpen, onClose }: AppSidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isInstalled } = usePwaInstall();
  const { t } = useAppLocale();
  const mobileDialogRef = useRef<HTMLDivElement>(null);

  // Keep the drawer mounted while it slides out, then unmount it.
  const [wasOpen, setWasOpen] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    setIsClosing(!isOpen);
  }

  useEffect(() => {
    if (!isClosing) {
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = window.setTimeout(
      () => setIsClosing(false),
      reduceMotion ? 0 : DRAWER_CLOSE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isClosing]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const dialog = mobileDialogRef.current;
    if (!dialog) {
      return;
    }

    const getFocusableElements = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );

    const closeButton = dialog.querySelector<HTMLElement>(
      "[data-drawer-close]",
    );
    (closeButton ?? dialog).focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose?.();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusableElements = getFocusableElements();
      const firstElement = focusableElements[0];
      const lastElement = focusableElements.at(-1);

      if (!firstElement || !lastElement) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      if (
        event.shiftKey &&
        (document.activeElement === firstElement ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        lastElement.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === lastElement ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const sidebar = (
    <aside className="manrope flex h-full w-60 max-w-[85vw] shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-border-hairline bg-fog-white pb-[env(safe-area-inset-bottom)] text-ink-black">
      <div className="flex items-start justify-between px-6 pt-6 pb-8">
        <div>
          <p className="instrument-serif text-2xl font-normal tracking-tight text-ink-black">
            Hone
          </p>
          <p className="mt-1 text-xs text-text-base">{t.shell.tagline}</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="-mt-1 -mr-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-text-base transition-colors hover:bg-mist-gray hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade-deep focus-visible:ring-offset-2 md:hidden"
            aria-label={t.shell.closeNavigation}
            data-drawer-close
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3" aria-label={t.shell.appNavigation}>
        {NAV_ITEMS.map(({ icon: Icon, labelKey, href, tour }) => {
          const active = isNavItemActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              data-tour={tour}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors md:min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade-deep focus-visible:ring-offset-2",
                active
                  ? "bg-jade-mist font-medium text-jade-deep"
                  : "text-text-base hover:bg-mist-gray hover:text-ink-black",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.shell.nav[labelKey]}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-border-hairline px-3 pt-4 pb-6">
        {!isInstalled && (
          <Link
            href="/download"
            onClick={onClose}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-border-hairline px-3 py-2.5 text-sm text-text-base transition-colors hover:bg-mist-gray hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade-deep focus-visible:ring-offset-2 md:min-h-0"
          >
            <Smartphone className="h-4 w-4 shrink-0 text-jade-deep" aria-hidden="true" />
            {/* The 240px sidebar can't fit the label and badge on one row, so
                stack them instead of squeezing the label into one word per line. */}
            <span className="flex min-w-0 flex-col items-start gap-1">
              <span className="whitespace-nowrap">{t.shell.installApp}</span>
              <ComingSoonBadge />
            </span>
          </Link>
        )}
        <Link
          href="/practice"
          onClick={onClose}
          className="manrope inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-(--radius-buttons) border border-jade-deep bg-jade-deep px-3 text-sm font-normal text-paper-white transition-colors hover:bg-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade-deep focus-visible:ring-offset-2"
        >
          <Dumbbell className="h-4 w-4 shrink-0" aria-hidden="true" />
          {/* One line in every language ("Começar a praticar" used to wrap at
              the sidebar's width); truncates instead if it ever outgrows it. */}
          <span className="min-w-0 truncate">{t.shell.startPractice}</span>
        </Link>
        <div className="flex items-center justify-between gap-2 px-2">
          <span className="text-xs text-text-base">{t.common.language}</span>
          <AppLocaleSwitcher />
        </div>
        {user && (
          <p className="truncate px-2 text-xs text-text-base" title={user.name}>
            {user.name}
          </p>
        )}
        <button
          type="button"
          onClick={logout}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-text-base transition-colors hover:bg-mist-gray hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade-deep focus-visible:ring-offset-2"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {t.shell.signOut}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:flex">{sidebar}</div>

      {/* Mobile drawer overlay: the backdrop fades and the panel slides in
          from the left; on close it plays in reverse before unmounting. */}
      {(isOpen || isClosing) && (
        <div
          ref={mobileDialogRef}
          id="app-mobile-navigation"
          data-state={isOpen ? "open" : "closed"}
          className={cn(
            "fixed inset-0 z-[60] md:hidden",
            !isOpen && "pointer-events-none",
          )}
          role="dialog"
          aria-modal="true"
          aria-hidden={!isOpen || undefined}
          aria-label={t.shell.appNavigation}
          tabIndex={-1}
        >
          {/* Backdrop fades on its own so the panel above stays opaque. */}
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-0 bg-black/50 motion-reduce:animate-none",
              isOpen
                ? "animate-in fade-in-0 duration-300 ease-out"
                : "animate-out fade-out-0 fill-mode-forwards duration-200 ease-in",
            )}
            onMouseDown={() => onClose?.()}
          />
          <div
            className={cn(
              "absolute inset-y-0 left-0 flex bg-fog-white pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] shadow-xl motion-reduce:animate-none",
              isOpen
                ? "animate-in slide-in-from-left duration-300 ease-out"
                : "animate-out slide-out-to-left fill-mode-forwards duration-200 ease-in",
            )}
          >
            {sidebar}
          </div>
        </div>
      )}
    </>
  );
}
