import { z } from "zod";

export const interviewLocaleSchema = z.enum(["en", "pt"]);

export type InterviewLocale = z.infer<typeof interviewLocaleSchema>;

export const LANGUAGE_SECTION_HEADER = "## Language";

const INTERVIEW_LOCALE_PROMPT: Record<InterviewLocale, string> = {
  en: "Conduct and write all user-facing output in English only.",
  pt: "Conduct and write all user-facing output in Portuguese only.",
};

export type ClosingFeedbackCopy = {
  wentWellHeader: string;
  workOnHeader: string;
  replyInstruction: string;
};

const CLOSING_FEEDBACK_COPY: Record<InterviewLocale, ClosingFeedbackCopy> = {
  en: {
    wentWellHeader: "## What went well",
    workOnHeader: "## What to work on",
    replyInstruction: "Reply in English.",
  },
  pt: {
    wentWellHeader: "## O que você fez bem",
    workOnHeader: "## O que precisa trabalhar",
    replyInstruction: "Reply in Portuguese.",
  },
};

export function buildInterviewLocalePromptBlock(
  locale: InterviewLocale,
): string {
  return `${LANGUAGE_SECTION_HEADER}
${INTERVIEW_LOCALE_PROMPT[locale]}`;
}

/**
 * Notice older versions appended to the saved closing feedback while the
 * review items were generated. It is no longer stored (the generation status
 * lives on the session), but sessions saved before still carry it.
 */
export const LEGACY_CLOSING_FEEDBACK_NOTICES: Record<InterviewLocale, string> =
  {
    en: "Your review items are being generated and will be available shortly",
    pt: "Seus itens estão sendo gerados, estarão disponíveis em breve",
  };

/** Removes the legacy "items are being generated" notice from the end of a closing feedback. */
export function stripLegacyClosingFeedbackNotice(content: string): string {
  const trimmed = content.trimEnd();
  for (const notice of Object.values(LEGACY_CLOSING_FEEDBACK_NOTICES)) {
    if (trimmed.endsWith(notice)) {
      return trimmed.slice(0, -notice.length).trimEnd();
    }
  }
  return content;
}

export function getClosingFeedbackCopy(
  locale: InterviewLocale,
): ClosingFeedbackCopy {
  return CLOSING_FEEDBACK_COPY[locale];
}
