import type {
  ContentEntityType,
  TranslatableFields,
} from "@/modules/content-translation/types/translatable-content";
import type { InterviewLocale } from "@/shared";

export type ContentTranslationKey = {
  entityType: ContentEntityType;
  entityId: string;
};

export type CachedContentTranslation = ContentTranslationKey & {
  sourceHash: string;
  payload: unknown;
};

export type ContentTranslationEntry = ContentTranslationKey & {
  sourceHash: string;
  payload: TranslatableFields;
};

/** Stored translations, one per (entityType, entityId, locale). */
export interface IContentTranslationCache {
  findMany(
    locale: InterviewLocale,
    keys: ContentTranslationKey[],
  ): Promise<CachedContentTranslation[]>;
  /** Inserts or replaces; safe when another request saves the same key. */
  saveMany(
    locale: InterviewLocale,
    entries: ContentTranslationEntry[],
  ): Promise<void>;
}
