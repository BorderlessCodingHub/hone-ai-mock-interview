import type { AppLocale } from "@/features/app-locale/app-locale";

const EXPLAINED: Record<AppLocale, string> = {
  en: "explained",
  pt: "explicação",
};

/**
 * The search query for a study topic: topic and angle plus "explained" in the
 * app language. Built by the app from the item's labels, never by the AI.
 */
export function buildSearchQuery(
  topic: string,
  angle: string | null | undefined,
  locale: AppLocale,
): string {
  const parts = [topic, angle ?? ""]
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  // "Idempotency — idempotency keys" reads better without the repeat.
  const unique = parts.filter(
    (part, index) =>
      parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) ===
      index,
  );
  return [...unique, EXPLAINED[locale]].join(" ");
}

export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?${new URLSearchParams({ search_query: query })}`;
}

export function googleSearchUrl(query: string): string {
  return `https://www.google.com/search?${new URLSearchParams({ q: query })}`;
}
