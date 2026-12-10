import type { createContentTranslationNode } from "@/infrastructure/ai/langgraph/nodes/content-translation-node";
import type {
  IContentTranslator,
  TranslationSegment,
} from "@/modules/content-translation/protocols/content-translator";
import type { InterviewLocale } from "@/shared";

export class ContentTranslatorAdapter implements IContentTranslator {
  constructor(
    private readonly translateSegments: ReturnType<
      typeof createContentTranslationNode
    >,
  ) {}

  async translate(
    segments: TranslationSegment[],
    targetLocale: InterviewLocale,
  ): Promise<Map<string, string>> {
    if (segments.length === 0) {
      return new Map();
    }

    const output = await this.translateSegments(segments, targetLocale);
    const knownIds = new Set(segments.map((segment) => segment.id));

    return new Map(
      output.translations
        .filter((item) => knownIds.has(item.id))
        .map((item) => [item.id, item.text]),
    );
  }
}
