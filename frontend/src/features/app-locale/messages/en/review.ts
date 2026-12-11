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
    nothingToApply:
      "Session ended. No topic was answered, so there's nothing to apply.",
    progress: (
      topic: number,
      totalTopics: number,
      question: number,
      totalQuestions: number,
    ) =>
      `Topic ${topic}/${totalTopics} — Question ${question}/${totalQuestions}`,
  },
  /**
   * Repeat / Skip / End in a review session. Same keys as
   * `interview.actions` (the same components render both).
   */
  actions: {
    groupLabel: "Question actions",
    repeat: "Repeat",
    repeatLabel: "Ask for the question again",
    skip: "Skip topic",
    skipLabel: "Skip this topic and move to the next one",
    end: "End session",
    endLabel: "End the review session now",
    working: "Working…",
    endTitle: "End the review session now?",
    endDescription:
      "You'll get results for the topics you answered. Skipped and unanswered topics stay as they are.",
    endDraftNote: "Your unsent answer won't be included.",
    endConfirm: "End session",
    skipTitle: "Skip this topic?",
    skipDescription:
      "Your unsent answer will be discarded and this topic won't be evaluated.",
    skipConfirm: "Skip topic",
    cancel: "Cancel",
    keepAnswering: "Keep answering",
    chipRepeat: "You asked to repeat the question",
    chipSkip: "You skipped this topic",
    chipEnd: "You ended the session early",
    endedEarly: "Ended early",
    endedToast: "Session ended. Review your results.",
    endedBanner: "Session ended early",
    /** "Ended early · 2 of 4 topics" */
    endedEarlyStatus: (reached: number, total: number) =>
      `Ended early · ${reached} of ${total} ${total === 1 ? "topic" : "topics"}`,
    skippedCount: (count: number) =>
      `${count} ${count === 1 ? "topic" : "topics"} skipped`,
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
    /** Topics the session never evaluated (no apply controls). */
    coverage: {
      skipped: "Skipped",
      not_answered: "Not answered",
    },
    notEvaluated:
      "Not evaluated. This topic stays in your study list as it is.",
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
