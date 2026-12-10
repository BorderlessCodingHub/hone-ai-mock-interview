"use client";

import { LocaleSwitcherPill } from "@/features/site-locale/locale-switcher-pill";

import { useAppLocale } from "./app-locale-provider";

/** Segmented "EN | PT" pill for the app sidebar / mobile drawer. */
export function AppLocaleSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useAppLocale();

  return (
    <LocaleSwitcherPill
      locale={locale}
      onChange={setLocale}
      ariaLabel={t.common.language}
      className={className}
    />
  );
}
