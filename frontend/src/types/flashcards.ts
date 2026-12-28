/** The automatic card of a review item, or one of its three note cards. */
export type FlashcardField = "auto" | "definition" | "example" | "trade_off";

export type FlashcardResult = "remembered" | "forgot";

export type FlashcardSchedule = {
  reviewItemId: string;
  field: FlashcardField;
  /** 0 for a card never answered. */
  intervalDays: number;
  /** Null for a card never answered (due now). */
  dueAt: string | null;
};

export type ListFlashcardsResponse = {
  cards: FlashcardSchedule[];
  dueCount: number;
  totalCards: number;
  noteCards: number;
  nextDueAt: string | null;
};

export type AnswerFlashcardResponse = { card: FlashcardSchedule };
