"use client";

import { useEffect, useState } from "react";
import type { ComponentType, Ref, SVGProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  BookOpen,
  Dumbbell,
  LayoutDashboard,
  Menu,
  MessageSquare,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";

import { isNavItemActive } from "./app-sidebar";

const TAB_ITEMS = [
  { icon: LayoutDashboard, labelKey: "dashboard", href: "/dashboard" },
  { icon: Dumbbell, labelKey: "practice", href: "/practice" },
  { icon: BookOpen, labelKey: "study", href: "/study" },
  { icon: MessageSquare, labelKey: "feedback", href: "/feedback" },
] as const;

/** The drawer's own pages: the blob rests on "More" while one is open. */
const MORE_PATHS = ["/resumes", "/profile", "/how-to-do-well"];

const MORE_INDEX = TAB_ITEMS.length;

/**
 * The pill's look. Kept in one place so a restyle touches only this map.
 */
const PILL_STYLE = {
  // Frosted glass in the app's warm palette (index.css): the page shows
  // through, blurred, as it scrolls behind the pill.
  pill: "tab-pill-glass",
  // A denser mint glass under the active tab, with the deep primary icon
  // (well above 3:1 on it).
  blob: "tab-pill-glass-blob",
  active: "text-primary-strong",
  idle: "text-text-base hover:text-text-strong",
  focus: "focus-visible:ring-primary/60",
};

/**
 * Where the blob was when the previous page's tab bar unmounted. Each page
 * renders its own AppShell, so the bar remounts on every navigation; the
 * blob starts from here and slides to the new tab.
 */
let lastBlobIndex: number | null = null;

const BLOB_SPRING = {
  type: "spring",
  stiffness: 500,
  damping: 38,
  mass: 1,
} as const;

function activeIndexFor(pathname: string): number | null {
  const index = TAB_ITEMS.findIndex(({ href }) =>
    isNavItemActive(pathname, href),
  );
  if (index >= 0) {
    return index;
  }
  return MORE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  )
    ? MORE_INDEX
    : null;
}

type AppTabBarProps = {
  /** Opens the navigation drawer, which holds everything else. */
  onOpenMore: () => void;
  isMoreOpen: boolean;
  moreButtonRef?: Ref<HTMLButtonElement>;
};

/**
 * Phone-only bottom navigation for the main sections: a floating,
 * icon-only pill whose active item sits on a blob that slides between
 * tabs. "More" opens the drawer (Resumes, Profile, help, language, sign
 * out). Labels stay available to screen readers (visually hidden text).
 *
 * The outer `.app-tab-bar` is a transparent slot over the bottom of the
 * page (see index.css): content scrolls behind the pill, and the page pads
 * its end by the slot (--app-tab-bar-space) so its last item and any
 * composer end above the pill. Hidden from md up, where the sidebar is
 * always visible.
 */
export function AppTabBar({
  onOpenMore,
  isMoreOpen,
  moreButtonRef,
}: AppTabBarProps) {
  const pathname = usePathname();
  const { t } = useAppLocale();
  const reduceMotion = useReducedMotion();

  const activeIndex = activeIndexFor(pathname);
  // Read once per mount: where the previous page's blob rested.
  const [previousIndex] = useState(() => lastBlobIndex);
  const blobIndex = activeIndex ?? previousIndex ?? 0;
  const startIndex = reduceMotion ? blobIndex : (previousIndex ?? blobIndex);

  useEffect(() => {
    if (activeIndex !== null) {
      lastBlobIndex = activeIndex;
    }
  }, [activeIndex]);

  return (
    <nav
      aria-label={t.shell.mainSections}
      data-tour="tour-mobile-menu"
      className="app-tab-bar pointer-events-none flex shrink-0 justify-center px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] md:hidden"
    >
      <div
        data-tab-pill=""
        className={cn(
          "pointer-events-auto relative flex h-14 w-full max-w-sm items-stretch rounded-full p-1",
          PILL_STYLE.pill,
        )}
      >
        <motion.span
          aria-hidden="true"
          data-tab-blob=""
          className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/5)] p-0.5"
          initial={{
            x: `${startIndex * 100}%`,
            opacity: activeIndex === null ? 0 : 1,
          }}
          animate={{
            x: `${blobIndex * 100}%`,
            opacity: activeIndex === null ? 0 : 1,
          }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { ...BLOB_SPRING, opacity: { duration: 0.15 } }
          }
        >
          <span
            className={cn("block h-full w-full rounded-full", PILL_STYLE.blob)}
          />
        </motion.span>

        {TAB_ITEMS.map(({ icon, labelKey, href }, index) => {
          const active = activeIndex === index;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={tabClass(active)}
            >
              <TabIcon icon={icon} active={active} />
              <span className="sr-only">{t.shell.nav[labelKey]}</span>
            </Link>
          );
        })}
        <button
          ref={moreButtonRef}
          type="button"
          onClick={onOpenMore}
          aria-expanded={isMoreOpen}
          aria-controls="app-mobile-navigation"
          className={tabClass(activeIndex === MORE_INDEX)}
        >
          <TabIcon icon={Menu} active={activeIndex === MORE_INDEX} />
          <span className="sr-only">{t.shell.more}</span>
        </button>
      </div>
    </nav>
  );
}

function tabClass(active: boolean) {
  return cn(
    "group relative z-10 flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset",
    PILL_STYLE.focus,
    active ? PILL_STYLE.active : PILL_STYLE.idle,
  );
}

function TabIcon({
  icon: Icon,
  active,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement> & { strokeWidth?: number }>;
  active: boolean;
}) {
  return (
    // Press feedback: a quick, transform-only shrink while held.
    <span
      aria-hidden="true"
      className="flex transition-transform duration-100 ease-out group-active:scale-[0.86] motion-reduce:transition-none motion-reduce:group-active:scale-100"
    >
      <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.1 : 1.75} />
    </span>
  );
}
