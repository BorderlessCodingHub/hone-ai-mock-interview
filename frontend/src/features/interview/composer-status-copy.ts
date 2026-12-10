import type { AppLocale } from "../app-locale/app-locale";
import { APP_MESSAGES, type AppMessages } from "../app-locale/messages";

/**
 * Notes around the composer (a restored draft, no connection): UI copy, in
 * the app language.
 */
export type ComposerStatusCopy = AppMessages["interview"]["composerStatus"];

/**
 * For code outside React. Components read `t.interview.composerStatus` from
 * `useAppLocale()` instead.
 */
export function getComposerStatusCopy(locale: AppLocale): ComposerStatusCopy {
  return (APP_MESSAGES[locale] ?? APP_MESSAGES.en).interview.composerStatus;
}
