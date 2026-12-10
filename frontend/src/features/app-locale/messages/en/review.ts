/** English copy for the `review` namespace. See ../../README.md. */
export const review = {
  /** Result counts, joined with " · " (report and past-session results). */
  summary: {
    topicsReviewed: (n: number) =>
      n === 1 ? "1 topic reviewed" : `${n} topics reviewed`,
    markedLearned: (n: number) => `${n} marked as learned`,
    suggestedLearned: (n: number) => `${n} suggested as learned`,
    priorityChanges: (n: number) =>
      n === 1 ? "1 priority change" : `${n} priority changes`,
  },
  chat: {
    title: "Review session",
    loading: "Loading review session…",
    errorTitle: "We couldn't load this review session",
    loadFailed: "Failed to load review session",
    redirecting: "Redirecting…",
    welcome: "When you're ready, click to begin your review session.",
    start: "Start review session",
    evaluating: "Evaluating your answers…",
    nextTopic: "Next topic",
    turnInProgress:
      "Your previous answer is still being processed. Please wait a moment.",
    streamFailed: "Stream failed",
    progress: (
      topic: number,
      totalTopics: number,
      question: number,
      totalQuestions: number,
    ) => `Topic ${topic}/${totalTopics} — Question ${question}/${totalQuestions}`,
  },
  report: {
    title: "Review results",
    description:
      "See how the session went, then confirm what happens to your study list.",
    loading: "Loading review report…",
    errorTitle: "We couldn't load this review report",
    applied: "Review suggestions applied",
    applyFailed: "Failed to apply review suggestions",
    missingPriority: (topic: string) => `Choose a priority for "${topic}"`,
    apply: "Apply",
    applying: "Applying…",
  },
  card: {
    evaluationUnavailable: "Evaluation unavailable — choose an outcome below",
    suggestedLearned: "Suggested: mark as learned",
    suggestedPriority: {
      high: "Suggested: high priority",
      medium: "Suggested: medium priority",
      low: "Suggested: low priority",
    },
    noSuggestion: "No suggestion",
    outcome: "Review outcome",
    keepActive: "Keep active",
    markLearned: "Mark as learned",
    priority: "Priority",
    priorities: {
      low: "Low",
      medium: "Medium",
      high: "High",
    },
  },
};

export type ReviewMessages = typeof review;
