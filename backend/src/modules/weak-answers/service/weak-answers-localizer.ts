import type { IContentLocalizer } from "@/modules/content-translation/protocols/content-localizer";
import type { ISourceLocaleReader } from "@/modules/content-translation/protocols/source-locale-reader";
import type { WeakAnswerResponse } from "@/modules/weak-answers/validations/weak-answers-schemas";
import { logger, type InterviewLocale } from "@/shared";

type WeakAnswerFields = {
  question: string;
  feedback: string;
  topic: string;
  strongerAnswer?: string[];
};

/**
 * The AI-written fields of a weak answer. The stronger answer is only sent
 * when there is one, so older answers keep their cached translation (the
 * cache is keyed by a hash of these fields).
 */
export function weakAnswerTranslatableFields(item: {
  question: string;
  feedback: string;
  topic: string;
  strongerAnswer?: string[];
}): WeakAnswerFields {
  const fields: WeakAnswerFields = {
    question: item.question,
    feedback: item.feedback,
    topic: item.topic,
  };
  if (item.strongerAnswer && item.strongerAnswer.length > 0) {
    fields.strongerAnswer = item.strongerAnswer;
  }
  return fields;
}

/**
 * Returns weak answers with their AI-written text (interviewer question,
 * feedback, topic) in the UI locale. The candidate's answer is never
 * translated. The source locale is the one of the interview.
 */
export class WeakAnswersLocalizer {
  constructor(
    private readonly localizer: IContentLocalizer,
    private readonly sourceLocales: ISourceLocaleReader,
  ) {}

  async localize(
    items: WeakAnswerResponse[],
    locale: InterviewLocale | null,
  ): Promise<WeakAnswerResponse[]> {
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
          entityType: "weak_answer" as const,
          entityId: item.id,
          sourceLocale: item.sessionId
            ? (sessions.get(item.sessionId)?.interviewLocale ?? null)
            : null,
          fields: weakAnswerTranslatableFields(item),
          kinds: { topic: "label" as const },
        })),
      );

      return items.map((item, index) => ({ ...item, ...translated[index] }));
    } catch (error) {
      logger.warn("Weak answer localization failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      return items;
    }
  }
}
