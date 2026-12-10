import type { AppLocale } from "../../features/app-locale/app-locale";
import {
  errors as enErrors,
  type ErrorsMessages,
} from "../../features/app-locale/messages/en/errors";
import { errors as ptErrors } from "../../features/app-locale/messages/pt/errors";
import {
  DEFAULT_SITE_LOCALE,
  SITE_LOCALE_COOKIE,
  parseSiteLocale,
} from "../../features/site-locale/site-locale";

import { ApiError } from "./api-error";
import {
  GENERIC_STREAM_ERROR_MESSAGE,
  StreamError,
  StreamInterruptedError,
} from "./sse-stream";

export type ErrorKind = "server" | "network" | "notFound" | "other";

/** Error copy per app locale (features/app-locale/messages/<locale>/errors). */
const ERROR_MESSAGES: Record<AppLocale, ErrorsMessages> = {
  en: enErrors,
  pt: ptErrors,
};

/** English copy, kept for callers and tests that compare against it. */
export const ERROR_COPY = enErrors;

/** Error copy for a locale. */
export function getErrorCopy(locale: AppLocale): ErrorsMessages {
  return ERROR_MESSAGES[locale];
}

/**
 * UI language from the shared locale cookie (the app's source of truth), so
 * callers outside React (query client, mutation hooks) get localized copy
 * without threading the locale through. English on the server.
 */
export function currentLocale(): AppLocale {
  if (typeof document === "undefined") return DEFAULT_SITE_LOCALE;
  const match = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${SITE_LOCALE_COOKIE}=`));
  return parseSiteLocale(match?.split("=")[1]);
}

function bodyCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const code = (body as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

export function getErrorKind(error: unknown): ErrorKind {
  if (error instanceof ApiError) {
    if (error.status >= 500) return "server";
    if (error.status === 404) return "notFound";
    return "other";
  }
  if (error instanceof StreamInterruptedError) return "network";
  if (error instanceof StreamError) return "server";
  // fetch() rejects with a TypeError when the request never reaches a server.
  if (error instanceof TypeError) return "network";
  return "other";
}

/**
 * User-facing text for a failed request. Server errors and network
 * failures get friendly copy instead of raw text such as "Internal server
 * error"; 4xx messages and stream error events are written for users, so
 * they are kept (they come from the API, in its language). A 401 means the
 * session is gone. `locale` defaults to the shared locale cookie.
 */
export function getErrorMessage(
  error: unknown,
  fallback: string,
  locale: AppLocale = currentLocale(),
): string {
  const copy = ERROR_MESSAGES[locale];

  if (error instanceof StreamError) {
    // An error event without a code carries the client's English stand-in.
    if (error.message === GENERIC_STREAM_ERROR_MESSAGE) return copy.server;
    return error.message || fallback;
  }
  if (error instanceof StreamInterruptedError) {
    return copy.interrupted;
  }
  if (error instanceof ApiError) {
    if (bodyCode(error.body) === "turn_in_progress") {
      return copy.turnInProgress;
    }
    if (error.status === 401) return copy.sessionExpired;
    if (error.status === 503) return copy.unavailable;
    if (error.status === 502 || error.status === 504) return copy.timeout;
  }

  switch (getErrorKind(error)) {
    case "server":
      return copy.server;
    case "network":
      return copy.network;
    default:
      return error instanceof ApiError && error.message
        ? error.message
        : fallback;
  }
}
