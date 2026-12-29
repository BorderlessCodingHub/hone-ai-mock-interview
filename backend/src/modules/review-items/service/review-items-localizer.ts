import type { IContentLocalizer } from "@/modules/content-translation/protocols/content-localizer";
import type { ISourceLocaleReader } from "@/modules/content-translation/protocols/source-locale-reader";
import type { ReviewItemResponse } from "@/modules/review-items/validations/review-items-schemas";
import { weakAnswerTranslatableFields } from "@/modules/weak-answers/service/weak-answers-localizer";
import { logger, type InterviewLocale } from "@/shared";

/**
 * Returns review items with their AI-generated text (topic, angle,
 * description) in the UI locale. The source locale is the one of the
 * interview the item came from.
 */
export class ReviewItemsLocalizer {
  constructor(
    private readonly localizer: IContentLocalizer,
    private readonly sourceLocales: ISourceLocaleReader,
  ) {}

  async localize(
    items: ReviewItemResponse[],
    locale: InterviewLocale | null,
  ): Promise<ReviewItemResponse[]> {
    if (!locale || items.length === 0) {
      return items;
    }

    try {
      const sessions = await this.sourceLocales.findInterviewSessions(
        items.flatMap((item) => (item.sessionId ? [item.sessionId] : [])),
      );

      const translated = await this.localizer.localize(
        locale,
        items.map((item) => ({
          entityType: "review_item" as const,
          entityId: item.id,
          sourceLocale: item.sessionId
            ? (sessions.get(item.sessionId)?.interviewLocale ?? null)
            : null,
          fields: {
            topic: item.topic,
            angle: item.angle,
            description: item.description,
          },
          kinds: { topic: "label" as const, angle: "label" as const },
        })),
      );

      // The linked weak answers share the cache of the weak answers page.
      const linked = items.flatMap((item) =>
        item.weakAnswer ? [{ item, weakAnswer: item.weakAnswer }] : [],
      );
      const translatedAnswers = linked.length
        ? await this.localizer.localize(
            locale,
            linked.map(({ item, weakAnswer }) => ({
              entityType: "weak_answer" as const,
              entityId: weakAnswer.id,
              sourceLocale: item.sessionId
                ? (sessions.get(item.sessionId)?.interviewLocale ?? null)
                : null,
              fields: weakAnswerTranslatableFields(weakAnswer),
              kinds: { topic: "label" as const },
            })),
          )
        : [];
      const answerById = new Map(
        linked.map(({ weakAnswer }, index) => [
          weakAnswer.id,
          { ...weakAnswer, ...translatedAnswers[index] },
        ]),
      );

      return items.map((item, index) => ({
        ...item,
        ...translated[index],
        ...(item.weakAnswer && {
          weakAnswer: answerById.get(item.weakAnswer.id) ?? item.weakAnswer,
        }),
      }));
    } catch (error) {
      logger.warn("Review item localization failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      return items;
    }
  }

  async localizeOne(
    item: ReviewItemResponse,
    locale: InterviewLocale | null,
  ): Promise<ReviewItemResponse> {
    const [localized] = await this.localize([item], locale);
    return localized ?? item;
  }
}
