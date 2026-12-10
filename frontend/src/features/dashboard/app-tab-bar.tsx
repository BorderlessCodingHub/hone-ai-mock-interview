"use client";

import type { Ref } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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

const TAB_CLASS =
  "flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 px-1 text-[11px] leading-none font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-jade-deep";

type AppTabBarProps = {
  /** Opens the navigation drawer, which holds everything else. */
  onOpenMore: () => void;
  isMoreOpen: boolean;
  moreButtonRef?: Ref<HTMLButtonElement>;
};

/**
 * Phone-only bottom navigation for the main sections, like an installed
 * app's tab bar. "More" opens the drawer (Resumes, Profile, help, language,
 * sign out).
 * Pads for the home indicator; hidden from md up, where the sidebar is
 * always visible.
 */
export function AppTabBar({
  onOpenMore,
  isMoreOpen,
  moreButtonRef,
}: AppTabBarProps) {
  const pathname = usePathname();
  const { t } = useAppLocale();

  return (
    <nav
      aria-label={t.shell.mainSections}
      data-tour="tour-mobile-menu"
      className="app-tab-bar flex shrink-0 border-t border-border-hairline bg-paper-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TAB_ITEMS.map(({ icon: Icon, labelKey, href }) => {
        const active = isNavItemActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              TAB_CLASS,
              active ? "text-jade-deep" : "text-text-base hover:text-ink-black",
            )}
          >
            <Icon
              className="h-5 w-5 shrink-0"
              strokeWidth={active ? 2.25 : 1.75}
              aria-hidden="true"
            />
            <span className="max-w-full truncate">{t.shell.nav[labelKey]}</span>
          </Link>
        );
      })}
      <button
        ref={moreButtonRef}
        type="button"
        onClick={onOpenMore}
        aria-expanded={isMoreOpen}
        aria-controls="app-mobile-navigation"
        className={cn(TAB_CLASS, "text-text-base hover:text-ink-black")}
      >
        <Menu
          className="h-5 w-5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>{t.shell.more}</span>
      </button>
    </nav>
  );
}
