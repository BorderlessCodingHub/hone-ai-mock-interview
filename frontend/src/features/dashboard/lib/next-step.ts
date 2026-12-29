import type { ResumePreview } from "@/lib/api/resumes";
import type { SessionSummary } from "@/types/interview";
import type { ReviewItem } from "@/types/review-items";

/** The one action the dashboard puts first. */
export type NextStep =
  | {
      kind: "uploadResume";
      /** A résumé was uploaded and is still being read. */
      resumeProcessing: boolean;
    }
  | { kind: "continueInterview"; session: SessionSummary }
  | { kind: "reviewFlashcards"; dueCount: number }
  | { kind: "studyTopic"; item: ReviewItem }
  | {
      kind: "startInterview";
      /** No interview yet: the copy welcomes instead of nudging. */
      firstTime: boolean;
    };

type NextStepInput = {
  /** Null when the résumé list could not be loaded: that rule is skipped. */
  resumes: Pick<ResumePreview, "status">[] | null;
  sessions: SessionSummary[];
  reviewItems: ReviewItem[];
  /** Flashcards due today; null or 0 skips that rule. */
  dueFlashcards?: number | null;
};

function time(value: string): number {
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Picks the dashboard's next step, first match wins:
 * no ready résumé → upload one; an unfinished interview → continue the most
 * recent; flashcards due today → review them; an open high-priority topic
 * → study the oldest; else a new interview.
 */
export function deriveNextStep({
  resumes,
  sessions,
  reviewItems,
  dueFlashcards = null,
}: NextStepInput): NextStep {
  if (resumes && !resumes.some((resume) => resume.status === "ready")) {
    return {
      kind: "uploadResume",
      resumeProcessing: resumes.some(
        (resume) => resume.status === "processing",
      ),
    };
  }

  const unfinished = findUnfinishedInterview(sessions);
  if (unfinished) return { kind: "continueInterview", session: unfinished };

  if (dueFlashcards && dueFlashcards > 0) {
    return { kind: "reviewFlashcards", dueCount: dueFlashcards };
  }

  const topic = reviewItems
    .filter((item) => item.status === "active" && item.priority === "high")
    .sort((a, b) => time(a.createdAt) - time(b.createdAt))[0];
  if (topic) return { kind: "studyTopic", item: topic };

  return { kind: "startInterview", firstTime: sessions.length === 0 };
}

/** The most recently started interview that is not finished, if any. */
export function findUnfinishedInterview(
  sessions: SessionSummary[],
): SessionSummary | null {
  return (
    sessions
      .filter((session) => !session.isFinished)
      .sort((a, b) => time(b.createdAt) - time(a.createdAt))[0] ?? null
  );
}
