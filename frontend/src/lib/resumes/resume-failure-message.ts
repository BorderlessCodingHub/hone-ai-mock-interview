import type { AppLocale } from "../../features/app-locale/app-locale";
import { resumes as enResumes } from "../../features/app-locale/messages/en/resumes";
import { resumes as ptResumes } from "../../features/app-locale/messages/pt/resumes";
import type { ResumeFailureReason } from "../api/resumes";

const RESUME_FAILURE_MESSAGES: Record<
  AppLocale,
  Record<ResumeFailureReason, string>
> = {
  en: enResumes.failure,
  pt: ptResumes.failure,
};

export function getResumeFailureMessage(
  reason: ResumeFailureReason | undefined,
  locale: AppLocale = "en",
): string {
  const messages = RESUME_FAILURE_MESSAGES[locale];
  // Fall back for reasons added server-side that this client doesn't know yet.
  return (reason && messages[reason]) ?? messages.unknown;
}
