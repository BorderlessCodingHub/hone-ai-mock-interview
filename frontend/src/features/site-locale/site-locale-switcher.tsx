"use client";

import { LocaleSwitcherPill } from "./locale-switcher-pill";
import { useSiteLocale } from "./site-locale-provider";

/** Compact segmented "EN | PT" pill for the public navbar. */
export function SiteLocaleSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useSiteLocale();

  return (
    <LocaleSwitcherPill
      locale={locale}
      onChange={setLocale}
      ariaLabel={t.common.language}
      className={className}
    />
  );
}
