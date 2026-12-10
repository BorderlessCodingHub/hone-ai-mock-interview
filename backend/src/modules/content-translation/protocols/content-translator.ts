import type { TranslatableFieldKind } from "@/modules/content-translation/types/translatable-content";
import type { InterviewLocale } from "@/shared";

/** One piece of text to translate, with an id unique within the batch. */
export type TranslationSegment = {
  id: string;
  kind: TranslatableFieldKind;
  text: string;
};

/**
 * Translates a batch of text segments into the target locale in one call.
 * Returns the translated text per segment id; segments it could not translate
 * are left out. Rejects when the whole call fails.
 */
export interface IContentTranslator {
  translate(
    segments: TranslationSegment[],
    targetLocale: InterviewLocale,
  ): Promise<Map<string, string>>;
}
