import { getTopicLoopLabels } from "../lib/format-topic-angle";
import type {
  FlashcardField,
  FlashcardResult,
  FlashcardSchedule,
} from "@/types/flashcards";
import type { ReviewItem, StudyRoadmapArgument } from "@/types/review-items";

/** The copy that turns a topic into a card's question. */
export type FlashcardFrontCopy = Record<
  FlashcardField,
  (topic: string) => string
>;

/** Labels of the four argument parts on the back of the argument card. */
export type ArgumentPartsCopy = Record<keyof StudyRoadmapArgument, string>;

const ARGUMENT_PARTS: (keyof StudyRoadmapArgument)[] = [
  "direct",
  "evidence",
  "tradeOff",
  "whenNot",
];

/** "Direct answer: …" lines for the parts the user wrote. */
export function argumentBack(
  argument: StudyRoadmapArgument | undefined,
  labels: ArgumentPartsCopy,
): string {
  if (!argument) return "";
  return ARGUMENT_PARTS.filter((part) => argument[part]?.trim())
    .map((part) => `${labels[part]}: ${argument[part].trim()}`)
    .join("\n");
}

/** The stronger-answer structure as one bullet per line. */
export function strongerAnswerBack(bullets: string[] | undefined): string {
  return (bullets ?? [])
    .map((bullet) => bullet.trim())
    .filter(Boolean)
    .map((bullet) => `• ${bullet}`)
    .join("\n");
}

export type Flashcard = {
  key: string;
  reviewItemId: string;
  field: FlashcardField;
  /** The topic (the item's angle, as shown on the study cards). */
  topic: string;
  /** Its broader subject (the item's topic), shown above the question. */
  eyebrow: string | null;
  front: string;
  back: string;
  intervalDays: number;
};

export function flashcardKey(reviewItemId: string, field: FlashcardField) {
  return `${reviewItemId}:${field}`;
}

const NOTE_BY_FIELD: Record<
  "definition" | "example" | "trade_off",
  "definition" | "example" | "tradeOff"
> = {
  definition: "definition",
  example: "example",
  trade_off: "tradeOff",
} as const;

/**
 * The due cards with their text, in the order the server sent them. The
 * text comes from the (translated) review items: the automatic card's
 * answer is what the interview found missing, a note card's answer is the
 * user's own note, the argument card's answer is the user's "Build your
 * answer", and the question card asks the interviewer's real question with
 * the stronger-answer structure behind it. A card whose item or text is
 * gone is left out.
 */
export function buildDeck(
  schedules: FlashcardSchedule[],
  items: ReviewItem[],
  front: FlashcardFrontCopy,
  argumentParts?: ArgumentPartsCopy,
): Flashcard[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const deck: Flashcard[] = [];
  for (const schedule of schedules) {
    const item = byId.get(schedule.reviewItemId);
    if (!item) continue;
    const field = schedule.field;
    const back =
      field === "auto"
        ? item.description
        : field === "question"
          ? strongerAnswerBack(item.weakAnswer?.strongerAnswer)
          : field === "argument"
            ? argumentParts
              ? argumentBack(item.roadmap?.argument, argumentParts)
              : ""
            : (item.roadmap?.notes[NOTE_BY_FIELD[field]] ?? "");
    if (back.trim() === "") continue;
    // Same labels as the study card: the topic, then what to reinforce.
    const { title: topic, reinforce: eyebrow } = getTopicLoopLabels(
      item.topic,
      item.angle,
    );
    const question = item.weakAnswer?.question.trim();
    if (field === "question" && !question) continue;
    deck.push({
      key: flashcardKey(item.id, schedule.field),
      reviewItemId: item.id,
      field: schedule.field,
      topic,
      eyebrow: eyebrow || null,
      front: field === "question" ? question! : front[field](topic),
      back,
      intervalDays: schedule.intervalDays,
    });
  }
  return deck;
}

/** The last millisecond of `now`'s local day. */
export function endOfLocalDay(now: Date): Date {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return end;
}

export type SessionAnswer = {
  key: string;
  field: FlashcardField;
  result: FlashcardResult;
};

export type SessionState = {
  index: number;
  flipped: boolean;
  answers: SessionAnswer[];
  /** Where the last card left: 1 right (remembered), -1 left (forgot). */
  direction: 1 | -1;
};

export type SessionAction =
  | { type: "flip" }
  | { type: "answer"; result: FlashcardResult };

export function initialSession(): SessionState {
  return { index: 0, flipped: false, answers: [], direction: 1 };
}

/** One review session over a fixed deck: flip, then answer, card by card. */
export function sessionReducer(
  deck: Flashcard[],
  state: SessionState,
  action: SessionAction,
): SessionState {
  const card = deck[state.index];
  if (!card) return state;
  if (action.type === "flip") {
    return state.flipped ? state : { ...state, flipped: true };
  }
  // An answer only counts once the user has seen the back.
  if (!state.flipped) return state;
  return {
    index: state.index + 1,
    flipped: false,
    answers: [
      ...state.answers,
      { key: card.key, field: card.field, result: action.result },
    ],
    direction: action.result === "remembered" ? 1 : -1,
  };
}

export function sessionCounts(answers: SessionAnswer[]) {
  const remembered = answers.filter((a) => a.result === "remembered").length;
  return {
    reviewed: answers.length,
    remembered,
    forgot: answers.length - remembered,
  };
}

/** The earliest of the given due dates (ISO), or null. */
export function earliestDue(
  dates: (string | null | undefined)[],
): string | null {
  let best: string | null = null;
  for (const date of dates) {
    if (date && (best === null || Date.parse(date) < Date.parse(best))) {
      best = date;
    }
  }
  return best;
}

export type NextReviewCopy = {
  today: string;
  tomorrow: string;
  inDays: (days: number) => string;
};

/** "tomorrow", "in 3 days"…, counted in local calendar days. */
export function formatNextReview(
  dueAt: string,
  now: Date,
  copy: NextReviewCopy,
): string {
  const startOf = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round(
    (startOf(new Date(dueAt)) - startOf(now)) / (24 * 60 * 60 * 1000),
  );
  if (days <= 0) return copy.today;
  if (days === 1) return copy.tomorrow;
  return copy.inDays(days);
}

export type FlashcardsSource = "study_hub" | "dashboard" | "other";

/** The `?from=` of the review page, for analytics. */
export function parseFlashcardsSource(from: string | null): FlashcardsSource {
  if (from === "study") return "study_hub";
  if (from === "dashboard") return "dashboard";
  return "other";
}
