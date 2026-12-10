import type { IContentLocalizer } from "@/modules/content-translation/protocols/content-localizer";
import type { ISourceLocaleReader } from "@/modules/content-translation/protocols/source-locale-reader";
import type { ListMessagesResult } from "@/modules/interview/service/session-service";
import { logger, type InterviewLocale } from "@/shared";

/**
 * Translates the closing feedback of a finished interview (its last
 * interviewer message, shown on the feedback page) into the UI locale. The
 * rest of the conversation is left as it was.
 */
export class ClosingFeedbackLocalizer {
  constructor(
    private readonly localizer: IContentLocalizer,
    private readonly sourceLocales: ISourceLocaleReader,
  ) {}

  /**
   * @param isNewestPage true when the page holds the newest messages (no
   * `before` cursor): only that page can contain the closing feedback.
   */
  async localize(
    sessionId: string,
    result: ListMessagesResult,
    isNewestPage: boolean,
    locale: InterviewLocale | null,
  ): Promise<ListMessagesResult> {
    const last = result.messages.at(-1);

    if (!locale || !isNewestPage || !last || last.role !== "ai") {
      return result;
    }

    try {
      const session = (
        await this.sourceLocales.findInterviewSessions([sessionId])
      ).get(sessionId);

      if (!session?.isFinished) {
        return result;
      }

      const [translated] = await this.localizer.localize(locale, [
        {
          entityType: "interview_closing_feedback",
          entityId: last.id,
          sourceLocale: session.interviewLocale,
          fields: { content: last.content },
          kinds: { content: "markdown" },
        },
      ]);

      if (!translated || translated.content === last.content) {
        return result;
      }

      return {
        ...result,
        messages: [
          ...result.messages.slice(0, -1),
          { ...last, content: translated.content },
        ],
      };
    } catch (error) {
      logger.warn("Closing feedback localization failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      return result;
    }
  }
}
