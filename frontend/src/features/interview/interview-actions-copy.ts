import type { AppLocale } from "../app-locale/app-locale";
import { APP_MESSAGES, type AppMessages } from "../app-locale/messages";

/** Labels for Repeat / Skip / End: UI copy, in the app language. */
export type InterviewActionsCopy = AppMessages["interview"]["actions"];

/**
 * For code outside React. Components read `t.interview.actions` from
 * `useAppLocale()` instead.
 */
export function getInterviewActionsCopy(
  locale: AppLocale,
): InterviewActionsCopy {
  return (APP_MESSAGES[locale] ?? APP_MESSAGES.en).interview.actions;
}
