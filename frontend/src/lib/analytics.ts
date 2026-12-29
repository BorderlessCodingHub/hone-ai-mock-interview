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
  | {
      name: "interview_review_viewed";
      properties: { source: "toggle" | "link" | "banner" };
    }
  | {
      name: "interview_feedback_submitted";
      properties: { rating: "up" | "down"; has_comment: boolean };
    }
  | { name: "resume_uploaded"; properties: { file_type: string } }
  | { name: "review_session_started"; properties: { items: number } }
  | { name: "review_session_finished"; properties?: undefined }
  | {
      name: "onboarding_completed";
      properties: { status: "finished" | "skipped" };
    }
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
        card_type:
          | "auto"
          | "definition"
          | "example"
          | "trade_off"
          | "argument"
          | "question";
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
    }
  // Topic learning loop: counts and enums only, never the user's text.
  | {
      name: "topic_tips_viewed";
      properties: { has_weak_answer: boolean; has_stronger_answer: boolean };
    }
  | { name: "stronger_answer_viewed"; properties: { bullets: number } }
  | { name: "argument_saved"; properties: { fields_filled: number } }
  | {
      name: "topic_practice_started";
      properties: { source: "topic_page"; has_original_question: boolean };
    }
  | {
      name: "topic_practice_completed";
      properties: {
        answers: number;
        suggested_status: "active" | "learned" | "none";
      };
    }
  | {
      name: "topic_marked_learned_from_loop";
      properties: { practiced: boolean };
    }
  // Dashboard evolution and habit: counts and enums only.
  | {
      name: "evolution_viewed";
      properties: {
        scored_interviews: number;
        trend: "up" | "steady" | "none";
        has_weekly_goal: boolean;
        mastered_topics: number;
      };
    }
  | {
      name: "weekly_goal_set";
      properties: { goal: number; cleared: boolean; had_goal: boolean };
    }
  | {
      name: "evolution_celebration_shown";
      properties: { kind: "record" | "mastered"; value: number };
    }
  | {
      name: "interview_score_viewed";
      properties: { band: "developing" | "good" | "ready"; has_delta: boolean };
    }
  | {
      name: "next_step_shown";
      properties: {
        kind:
          | "uploadResume"
          | "continueInterview"
          | "reviewFlashcards"
          | "studyTopic"
          | "startInterview";
        due_flashcards: number;
      };
    };

export function trackEvent(event: AnalyticsEvent): void {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.capture(event.name, event.properties);
}
