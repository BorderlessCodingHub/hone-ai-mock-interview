import posthog from "posthog-js";

export type AnalyticsEvent =
  | { name: "practice_session_started"; properties: { level: string; turns: number } }
  | { name: "interview_completed"; properties: { turns: number } }
  | { name: "interview_review_viewed"; properties: { source: "toggle" | "link" | "banner" } }
  | { name: "interview_feedback_submitted"; properties: { rating: "up" | "down"; has_comment: boolean } }
  | { name: "resume_uploaded"; properties: { file_type: string } }
  | { name: "review_session_started"; properties: { items: number } }
  | { name: "review_session_finished"; properties?: undefined }
  | { name: "onboarding_completed"; properties: { status: "finished" | "skipped" } };

export function trackEvent(event: AnalyticsEvent): void {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.capture(event.name, event.properties);
}
