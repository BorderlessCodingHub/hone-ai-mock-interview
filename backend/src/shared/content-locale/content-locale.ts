import type { Request } from "express";

import {
  interviewLocaleSchema,
  type InterviewLocale,
} from "@/shared/interview-locale/interview-locale";

/**
 * Header the frontend sends with every request to say which language the UI
 * is in. AI-generated content stored in another language is translated into
 * it before it is returned. Absent or invalid means "no translation".
 */
export const CONTENT_LOCALE_HEADER = "X-Hone-Locale";

/** Parses a raw header value into a UI locale, or `null` when absent/invalid. */
export function parseContentLocale(value: unknown): InterviewLocale | null {
  const raw = Array.isArray(value) ? value[0] : value;

  if (typeof raw !== "string") {
    return null;
  }

  const result = interviewLocaleSchema.safeParse(raw.trim().toLowerCase());
  return result.success ? result.data : null;
}

/** The UI locale of the request (`X-Hone-Locale`), or `null`. */
export function getContentLocale(
  req: Pick<Request, "headers">,
): InterviewLocale | null {
  return parseContentLocale(req.headers[CONTENT_LOCALE_HEADER.toLowerCase()]);
}
