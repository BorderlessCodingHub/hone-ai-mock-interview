import posthog from "posthog-js";

export type AnalyticsEvent =
  | {
      name: "practice_session_started";
      // Never the job text itself: only whether one was given and its size.
      properties: {
        level: string;
        turns: number;
        has_job_description: boolean;
        job_description_length: number;
      };
    }
  | { name: "interview_completed"; properties: { turns: number } }
  | { name: "interview_review_viewed"; properties: { source: "toggle" | "link" | "banner" } }
  | { name: "interview_feedback_submitted"; properties: { rating: "up" | "down"; has_comment: boolean } }
  | { name: "resume_uploaded"; properties: { file_type: string } }
  | { name: "review_session_started"; properties: { items: number } }
  | { name: "review_session_finished"; properties?: undefined }
  | { name: "onboarding_completed"; properties: { status: "finished" | "skipped" } }
  // Flashcards: counts and enums only, never card text or topic names.
  | {
      name: "flashcards_opened";
      properties: {
        due_count: number;
        total_cards: number;
        source: "study_hub" | "dashboard" | "other";
      };
    }
  | {
      name: "flashcard_answered";
      properties: {
        result: "remembered" | "forgot";
        card_type: "auto" | "definition" | "example" | "trade_off";
        interval_days_after: number;
      };
    }
  | {
      name: "flashcards_session_completed";
      properties: {
        cards_reviewed: number;
        remembered_count: number;
        forgot_count: number;
        duration_seconds: number;
      };
    }
  // Never the note text: only which field and whether it is the item's first.
  | {
      name: "study_note_saved";
      properties: {
        field: "definition" | "example" | "trade_off";
        is_first_note_for_item: boolean;
      };
    };

export function trackEvent(event: AnalyticsEvent): void {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.capture(event.name, event.properties);
}
