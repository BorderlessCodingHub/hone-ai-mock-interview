/** English copy for the `feedback` namespace. See ../../README.md. */
export const feedback = {
  title: "Feedback",
  /** Shown when a report's resume has no name. */
  resumeFallback: "Resume",
  /** Labels for the interview level (API value → label). */
  levels: {
    entry: "Entry",
    mid: "Mid",
    senior: "Senior",
  },
  list: {
    /** Completes the panel toggle's "Show …" / "Hide …". */
    toggleLabel: "feedback reports",
    backToReport: "Back to report",
    loading: "Loading feedbacks…",
    errorTitle: "Reports didn't load",
    errorFallback: "Failed to load feedback reports",
    emptyTitle: "No feedback yet",
    emptyDescription: "Complete an interview to see its feedback here.",
    goPractice: "Go practice",
    deleteTitle: "Delete feedback",
    deleteAriaLabel: (resumeName: string) =>
      `Delete feedback for ${resumeName}`,
  },
  deleteDialog: {
    title: "Delete this feedback?",
    description:
      "This will permanently delete this interview and its conversation. Study topics and weak answers are kept.",
  },
  detailsUnavailable:
    "Feedback details are unavailable because reports could not be loaded.",
  selectTitle: "Select a feedback report",
  selectDescription:
    "Choose a completed interview evaluation to review its details and generated topics.",
  detail: {
    title: "Feedback details",
    sourceResume: (resumeName: string) => `Source CV: ${resumeName}`,
    loading: "Loading feedback details…",
    errorTitle: "We couldn't load this feedback",
    errorFallback: "Failed to load feedback details",
    generalFeedback: "General Feedback",
    noGeneralFeedback: "No general feedback found",
    studyTopics: "Study Topics Generated",
    loadingTopics: "Loading topics…",
    topicsErrorTitle: "Study topics didn't load",
    topicsErrorFallback: "Failed to load study topics",
    noStudyTopics: "No study topics generated",
  },
};

export type FeedbackMessages = typeof feedback;
