import type {
  TranslatableContent,
  TranslatableFields,
} from "@/modules/content-translation/types/translatable-content";
import type { InterviewLocale } from "@/shared";

/**
 * Returns the fields of each content in the target locale (same order).
 * Implementations never throw: on failure the original fields come back.
 */
export interface IContentLocalizer {
  localize<F extends TranslatableFields>(
    targetLocale: InterviewLocale | null,
    contents: TranslatableContent<F>[],
  ): Promise<F[]>;
}
