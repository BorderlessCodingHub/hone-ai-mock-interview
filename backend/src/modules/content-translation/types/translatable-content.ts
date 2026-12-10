import type { InterviewLocale } from "@/shared";

/** Kinds of AI-generated records whose text can be translated and cached. */
export type ContentEntityType =
  | "review_item"
  | "weak_answer"
  | "review_session_item_labels"
  | "review_session_item_recap"
  | "review_session_topics"
  | "interview_closing_feedback";

/**
 * How a field reads, so the translator keeps its style:
 * - `label`: short lowercase topic/angle label
 * - `text`: plain sentence(s)
 * - `markdown`: markdown that must keep its structure
 */
export type TranslatableFieldKind = "label" | "text" | "markdown";

/** Translatable fields of one record: plain strings or lists of strings. */
export type TranslatableFields = Record<string, string | string[]>;

export type TranslatableContent<
  F extends TranslatableFields = TranslatableFields,
> = {
  entityType: ContentEntityType;
  entityId: string;
  /**
   * Language the text was generated in, or `null` when it is unknown (the
   * translator then leaves text already in the target language as is).
   */
  sourceLocale: InterviewLocale | null;
  fields: F;
  /** Style hint per field; fields not listed are `text`. */
  kinds?: Partial<Record<keyof F & string, TranslatableFieldKind>>;
};
