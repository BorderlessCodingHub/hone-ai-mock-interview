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
  session: {
    title: (level: string) => `Mock interview · ${level}`,
    questions: (count: number) =>
      `${count} ${count === 1 ? "question" : "questions"}`,
    resumeLine: (resumeName: string) => `Resume: ${resumeName}`,
    completed: "Completed",
  },
  list: {
    /** Completes the panel toggle's "Show …" / "Hide …". */
    toggleLabel: "feedback reports",
    backToReport: "Back to report",
    loading: "Loading feedbacks…",
    errorTitle: "Reports didn't load",
    errorFallback: "Failed to load feedback reports",
    emptyTitle: "Your feedback shows up here",
    emptyDescription:
      "Finish an interview to get a review of each answer and the topics to study next.",
    goPractice: "Start interview",
    /** No finished interview, but one in progress. */
    unfinishedDescription:
      "You have an interview in progress. Finish it to see its feedback here.",
    continueInterview: "Continue interview",
    deleteTitle: "Delete feedback",
    deleteAriaLabel: (label: string) => `Delete feedback: ${label}`,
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
    score: {
      title: "Interview score",
      label: (score: number, band: string) => `Score ${score} of 100, ${band}`,
      outOf: "of 100",
      bands: { developing: "Developing", good: "Good", ready: "Ready" },
      deltaUp: (delta: number) =>
        `+${delta} since your last interview at this level`,
      bandHint: {
        developing: "Building the habits. Each interview moves it.",
        good: "Solid answers. A few habits away from ready.",
        ready: "Ready for the real interview at this level.",
      },
      howToImprove: "How the score works",
    },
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
    generatingTopics:
      "Your study topics are being generated. They’ll be ready in a moment.",
  },
};

export type FeedbackMessages = typeof feedback;
