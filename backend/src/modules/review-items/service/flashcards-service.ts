import type { ReviewRepository } from "@/modules/interview/repository/review-repository";
import type { WeakAnswerRepository } from "@/modules/interview/repository/weak-answer-repository";
import type { ReviewItemRecord } from "@/modules/interview/types/review-item-record";
import type { WeakAnswerRecord } from "@/modules/interview/types/weak-answer-record";
import { resolveWeakAnswers } from "@/modules/review-items/service/review-items-service";
import type {
  FlashcardReviewRecord,
  FlashcardReviewRepository,
} from "@/modules/review-items/repository/flashcard-review-repository";
import type {
  StudyRoadmapRecord,
  StudyRoadmapRepository,
} from "@/modules/review-items/repository/study-roadmap-repository";
import type {
  AnswerFlashcardInput,
  FlashcardField,
  FlashcardResult,
  FlashcardSchedule,
  ListFlashcardsResponse,
} from "@/modules/review-items/validations/flashcard-schemas";
import { NotFoundError } from "@/shared";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A local "end of today" further away than this is not trusted. */
const MAX_UNTIL_AHEAD_MS = 36 * 60 * 60 * 1000;

/** "Lembrei" moves a card up this ladder; "Não lembrei" starts it over. */
export const INTERVAL_LADDER_DAYS = [1, 3, 7, 14, 30] as const;
const MAX_INTERVAL_DAYS = 30;

export function nextIntervalDays(
  currentDays: number,
  result: FlashcardResult,
): number {
  if (result === "forgot") return 1;
  const next = INTERVAL_LADDER_DAYS.find((days) => days > currentDays);
  return next ?? MAX_INTERVAL_DAYS;
}

type NoteCardField = "definition" | "example" | "trade_off";

const NOTE_FIELD_BY_CARD: Record<
  NoteCardField,
  keyof StudyRoadmapRecord["notes"]
> = {
  definition: "definition",
  example: "example",
  trade_off: "tradeOff",
};

/** True when at least one part of the user's argument is written. */
export function hasArgument(roadmap: StudyRoadmapRecord | undefined): boolean {
  if (!roadmap?.argument) return false;
  return Object.values(roadmap.argument).some((value) => value.trim() !== "");
}

/**
 * The cards of one item: the user's argument first (the topic's main card,
 * when written), the interviewer's question (when its weak answer has a
 * stronger-answer structure), always the automatic card, then one per note.
 */
export function cardFieldsFor(
  roadmap: StudyRoadmapRecord | undefined,
  options: { questionCard?: boolean } = {},
): FlashcardField[] {
  const fields: FlashcardField[] = [];
  if (hasArgument(roadmap)) fields.push("argument");
  if (options.questionCard) fields.push("question");
  fields.push("auto");
  if (!roadmap) return fields;
  for (const field of ["definition", "example", "trade_off"] as const) {
    if (roadmap.notes[NOTE_FIELD_BY_CARD[field]].trim() !== "") {
      fields.push(field);
    }
  }
  return fields;
}

function cardKey(reviewItemId: string, field: FlashcardField): string {
  return `${reviewItemId}:${field}`;
}

function toSchedule(
  reviewItemId: string,
  field: FlashcardField,
  review: FlashcardReviewRecord | undefined,
): FlashcardSchedule {
  return {
    reviewItemId,
    field,
    intervalDays: review?.intervalDays ?? 0,
    dueAt: review?.dueAt.toISOString() ?? null,
  };
}

/** The due cutoff: the client's end of day, kept between now and +36 h. */
export function dueCutoff(now: Date, until?: Date): Date {
  if (!until || Number.isNaN(until.getTime())) return now;
  const time = Math.min(
    Math.max(until.getTime(), now.getTime()),
    now.getTime() + MAX_UNTIL_AHEAD_MS,
  );
  return new Date(time);
}

/**
 * Flashcards built only from what the user already has (no AI): each
 * review item's automatic card and one card per non-empty roadmap note,
 * with simple spaced repetition per card.
 */
export class FlashcardsService {
  constructor(
    private readonly reviewRepository: ReviewRepository,
    private readonly studyRoadmapRepository: StudyRoadmapRepository,
    private readonly flashcardReviewRepository: FlashcardReviewRepository,
    private readonly weakAnswerRepository?: Pick<
      WeakAnswerRepository,
      "listByUserId"
    >,
  ) {}

  /** Items whose linked weak answer has a stronger-answer structure. */
  private async itemsWithQuestionCard(
    userId: number,
    items: ReviewItemRecord[],
  ): Promise<Set<string>> {
    if (!this.weakAnswerRepository || items.length === 0) return new Set();
    const weakAnswers: WeakAnswerRecord[] =
      await this.weakAnswerRepository.listByUserId(userId);
    const resolved = resolveWeakAnswers(items, weakAnswers);
    return new Set(
      [...resolved]
        .filter(([, answer]) => answer.strongerAnswer.length > 0)
        .map(([itemId]) => itemId),
    );
  }

  async listDue(
    userId: number,
    options: { now?: Date; until?: Date } = {},
  ): Promise<ListFlashcardsResponse> {
    const now = options.now ?? new Date();
    const cutoff = dueCutoff(now, options.until);
    const [items, roadmaps, reviews] = await Promise.all([
      this.reviewRepository.listByUserId(userId),
      this.studyRoadmapRepository.listByUserId(userId),
      this.flashcardReviewRepository.listByUserId(userId),
    ]);
    const roadmapByItem = new Map(roadmaps.map((r) => [r.reviewItemId, r]));
    const withQuestionCard = await this.itemsWithQuestionCard(userId, items);
    const reviewByCard = new Map(
      reviews.map((r) => [cardKey(r.reviewItemId, r.field), r]),
    );

    const overdue: { schedule: FlashcardSchedule; dueAt: number }[] = [];
    const fresh: FlashcardSchedule[] = [];
    let totalCards = 0;
    let noteCards = 0;
    let nextDue: number | null = null;

    // Oldest items first, so new cards come in the order they were found.
    const ordered = [...items].sort(
      (a, b) =>
        a.createdAt.getTime() - b.createdAt.getTime() ||
        a.id.localeCompare(b.id),
    );
    for (const item of ordered) {
      const fields = cardFieldsFor(roadmapByItem.get(item.id), {
        questionCard: withQuestionCard.has(item.id),
      });
      for (const field of fields) {
        totalCards += 1;
        if (field !== "auto" && field !== "question") noteCards += 1;
        const review = reviewByCard.get(cardKey(item.id, field));
        const schedule = toSchedule(item.id, field, review);
        if (!review) {
          // A topic already marked learned is not new study: its cards only
          // come back once they have an answer, on their own schedule.
          if (item.status !== "learned") fresh.push(schedule);
        } else if (review.dueAt.getTime() <= cutoff.getTime()) {
          overdue.push({ schedule, dueAt: review.dueAt.getTime() });
        } else if (nextDue === null || review.dueAt.getTime() < nextDue) {
          nextDue = review.dueAt.getTime();
        }
      }
    }

    overdue.sort((a, b) => a.dueAt - b.dueAt);
    const cards = [...overdue.map((entry) => entry.schedule), ...fresh];
    return {
      cards,
      dueCount: cards.length,
      totalCards,
      noteCards,
      nextDueAt: nextDue === null ? null : new Date(nextDue).toISOString(),
    };
  }

  async answer(
    userId: number,
    input: AnswerFlashcardInput,
    now: Date = new Date(),
  ): Promise<FlashcardSchedule> {
    const { reviewItemId, field, result } = input;
    const owns = await this.reviewRepository.existsByIdAndUserId(
      reviewItemId,
      userId,
    );
    if (!owns) throw new NotFoundError("Flashcard not found");

    if (field === "question") {
      const items = await this.reviewRepository.listByUserId(userId);
      const item = items.find((entry) => entry.id === reviewItemId);
      const withQuestionCard = item
        ? await this.itemsWithQuestionCard(userId, items)
        : new Set<string>();
      if (!withQuestionCard.has(reviewItemId)) {
        throw new NotFoundError("Flashcard not found");
      }
    } else if (field !== "auto") {
      const roadmap =
        await this.studyRoadmapRepository.findByUserIdAndReviewItemId(
          userId,
          reviewItemId,
        );
      if (!cardFieldsFor(roadmap ?? undefined).includes(field)) {
        throw new NotFoundError("Flashcard not found");
      }
    }

    const current = await this.flashcardReviewRepository.findOne(
      userId,
      reviewItemId,
      field,
    );
    const intervalDays = nextIntervalDays(current?.intervalDays ?? 0, result);
    const saved = await this.flashcardReviewRepository.save(
      userId,
      reviewItemId,
      field,
      {
        intervalDays,
        dueAt: new Date(now.getTime() + intervalDays * DAY_MS),
        reviewedAt: now,
      },
    );
    return toSchedule(reviewItemId, field, saved);
  }
}
