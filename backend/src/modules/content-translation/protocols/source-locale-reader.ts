import type { InterviewLocale } from "@/shared";

export type InterviewSessionLocaleInfo = {
  interviewLocale: InterviewLocale;
  isFinished: boolean;
};

/** Looks up the language AI-generated records were written in. */
export interface ISourceLocaleReader {
  /** Interview sessions by id (missing ids are left out). */
  findInterviewSessions(
    sessionIds: string[],
  ): Promise<Map<string, InterviewSessionLocaleInfo>>;
  /** Review item id → locale of the interview it came from (if known). */
  findReviewItemLocales(
    reviewItemIds: string[],
  ): Promise<Map<string, InterviewLocale>>;
  /**
   * Review session id → locale its items' topics were written in, when all of
   * its items agree on one (left out when unknown or mixed).
   */
  findReviewSessionTopicLocales(
    reviewSessionIds: string[],
  ): Promise<Map<string, InterviewLocale>>;
}
