import type { AppLocale } from "@/features/app-locale/app-locale";

/**
 * App recordings shown in the stories' phone, by path stem in public/.
 * English is the default set (`<stem>.mp4`); these were also recorded in
 * another app language, as `<stem>.<locale>.mp4` (+ `.webp` poster).
 */
export const LOCALIZED_CLIPS: Partial<Record<AppLocale, readonly string[]>> = {
  pt: [
    "/onboarding/app-practice",
    "/onboarding/app-feedback",
    "/onboarding/app-study",
    "/onboarding/tour-dashboard",
    "/onboarding/tour-resume",
    "/onboarding/tour-start",
    "/onboarding/tour-stats",
    "/onboarding/tour-review",
    "/onboarding/tour-sessions",
    "/onboarding/tour-nav",
  ],
};

/**
 * The clip to play for the app language: its recording in that language
 * when there is one, else the English one.
 */
export function clipForLocale(stem: string, locale: AppLocale): string {
  return LOCALIZED_CLIPS[locale]?.includes(stem) ? `${stem}.${locale}` : stem;
}
