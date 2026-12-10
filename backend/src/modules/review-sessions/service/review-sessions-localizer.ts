import type { IContentLocalizer } from "@/modules/content-translation/protocols/content-localizer";
import type { ISourceLocaleReader } from "@/modules/content-translation/protocols/source-locale-reader";
import type {
  TranslatableContent,
  TranslatableFields,
} from "@/modules/content-translation/types/translatable-content";
import type {
  ListReviewSessionsResult,
  ReviewSessionReport,
  ReviewSessionSummary,
} from "@/modules/review-sessions/service/review-sessions-service";
import { logger, type InterviewLocale } from "@/shared";

type LabelFields = { topic: string; angle: string };
type RecapFields = { wentWell: string[]; workOn: string[] };

type LabeledItem = {
  id: string;
  reviewItemId: string | null;
  topic: string;
  angle: string;
};

function labelContent(
  item: LabeledItem,
  sourceLocale: InterviewLocale | null,
): TranslatableContent<LabelFields> {
  return {
    entityType: "review_session_item_labels",
    entityId: item.id,
    sourceLocale,
    fields: { topic: item.topic, angle: item.angle },
    kinds: { topic: "label", angle: "label" },
  };
}

function logFailure(what: string, error: unknown): void {
  logger.warn(`Review session ${what} localization failed`, {
    error: error instanceof Error ? error.message : String(error),
  });
}

/**
 * Returns review session responses with their AI-generated text in the UI
 * locale: item topic/angle (source: the interview the review item came
 * from) and the study recap bullets "went well / work on" (source: the
 * study session's language). Study turns (the question/answer transcript)
 * are left as they are.
 */
export class ReviewSessionsLocalizer {
  constructor(
    private readonly localizer: IContentLocalizer,
    private readonly sourceLocales: ISourceLocaleReader,
  ) {}

  async localizeReport(
    report: ReviewSessionReport,
    locale: InterviewLocale | null,
  ): Promise<ReviewSessionReport> {
    if (!locale || report.items.length === 0) {
      return report;
    }

    try {
      const itemLocales = await this.findItemLocales(report.items);
      const contents: TranslatableContent<TranslatableFields>[] = [];

      for (const item of report.items) {
        contents.push(labelContent(item, itemLocales(item)));
        contents.push({
          entityType: "review_session_item_recap",
          entityId: item.id,
          sourceLocale: report.interviewLocale,
          fields: { wentWell: item.wentWell, workOn: item.workOn },
        });
      }

      const translated = await this.localizer.localize(locale, contents);

      return {
        ...report,
        items: report.items.map((item, index) => ({
          ...item,
          ...(translated[index * 2] as LabelFields),
          ...(translated[index * 2 + 1] as RecapFields),
        })),
      };
    } catch (error) {
      logFailure("report", error);
      return report;
    }
  }

  async localizeSummary(
    summary: ReviewSessionSummary,
    locale: InterviewLocale | null,
  ): Promise<ReviewSessionSummary> {
    if (!locale || summary.items.length === 0) {
      return summary;
    }

    try {
      const itemLocales = await this.findItemLocales(summary.items);
      const translated = await this.localizer.localize(
        locale,
        summary.items.map((item) => labelContent(item, itemLocales(item))),
      );

      return {
        ...summary,
        items: summary.items.map((item, index) => ({
          ...item,
          ...translated[index],
        })),
      };
    } catch (error) {
      logFailure("summary", error);
      return summary;
    }
  }

  async localizeList(
    result: ListReviewSessionsResult,
    locale: InterviewLocale | null,
  ): Promise<ListReviewSessionsResult> {
    if (!locale || result.sessions.length === 0) {
      return result;
    }

    try {
      const topicLocales =
        await this.sourceLocales.findReviewSessionTopicLocales(
          result.sessions.map((session) => session.id),
        );

      const translated = await this.localizer.localize(
        locale,
        result.sessions.map((session) => ({
          entityType: "review_session_topics" as const,
          entityId: session.id,
          sourceLocale: topicLocales.get(session.id) ?? null,
          fields: { topics: session.topics },
          kinds: { topics: "label" as const },
        })),
      );

      return {
        ...result,
        sessions: result.sessions.map((session, index) => ({
          ...session,
          ...translated[index],
        })),
      };
    } catch (error) {
      logFailure("list", error);
      return result;
    }
  }

  private async findItemLocales(
    items: LabeledItem[],
  ): Promise<(item: LabeledItem) => InterviewLocale | null> {
    const locales = await this.sourceLocales.findReviewItemLocales(
      items.flatMap((item) => (item.reviewItemId ? [item.reviewItemId] : [])),
    );
    return (item) =>
      item.reviewItemId ? (locales.get(item.reviewItemId) ?? null) : null;
  }
}
