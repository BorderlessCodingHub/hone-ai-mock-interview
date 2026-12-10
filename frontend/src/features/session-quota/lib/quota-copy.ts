/**
 * Session-quota copy, per app locale. The strings live in the app-locale
 * `quota` namespace; numbers always come from the API, never hardcoded
 * (SCQ-DEC-11). Components read `t.quota` from useAppLocale(); this module
 * serves the pure helpers (countdown formatting) and tests.
 */
import type { AppLocale } from "../../app-locale/app-locale";
import {
  quota as enQuota,
  type QuotaMessages,
} from "../../app-locale/messages/en/quota";
import { quota as ptQuota } from "../../app-locale/messages/pt/quota";

export type QuotaKind = "practice" | "study";

const QUOTA_MESSAGES: Record<AppLocale, QuotaMessages> = {
  en: enQuota,
  pt: ptQuota,
};

export function getQuotaCopy(locale: AppLocale): QuotaMessages {
  return QUOTA_MESSAGES[locale];
}

export function countdownCopy(locale: AppLocale): QuotaMessages["countdown"] {
  return QUOTA_MESSAGES[locale].countdown;
}

/** English copy, kept for existing callers and tests. */
export const quotaCopy = enQuota;
