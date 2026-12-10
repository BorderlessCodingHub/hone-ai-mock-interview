/** English copy for the `study` namespace. See ../../README.md. */
export const study = {
  title: "Study",
  description: "Manage your study backlog and start focused review sessions.",
  loadingPage: "Loading Study…",
  backToStudy: "Back to Study",
  notAuthenticated: "Not authenticated",
  sessionNotFound: "Review session not found",
  tabs: {
    ariaLabel: "Study topic status",
    active: "Active",
    learned: "Learned",
    insufficient: "Insufficient Answers",
  },
  hub: {
    maxSelection: (max: number) =>
      `You can select at most ${max} topics per session`,
    startFailed: "Failed to start review session",
    loadingTopics: "Loading topics…",
    topicsErrorTitle: "Study topics didn't load",
    topicsErrorFallback: "Failed to load study topics",
    emptyActiveTitle: "No active study topics yet",
    emptyActiveDescription:
      "Complete a mock interview to generate topics from your feedback.",
    goToPractice: "Go to Practice",
    emptyLearnedTitle: "No mastered topics yet",
    loadingAnswers: "Loading answers…",
    answersErrorTitle: "Insufficient answers didn't load",
    answersErrorFallback: "Failed to load insufficient answers",
    emptyAnswersTitle: "No insufficient answers yet",
    emptyAnswersDescription:
      "Answers that need more work will show up here after a mock interview.",
  },
  selection: {
    selected: (n: number) => `${n} selected`,
    starting: "Starting…",
    start: "Start review session",
  },
  resumeBanner: {
    inProgress: "Continue your review session",
    pendingReview: "Review your suggestions",
    resume: "Resume",
  },
  /** Priority badge on topic cards. */
  priorityShort: {
    high: "High",
    medium: "Medium",
    low: "Low",
  },
  priority: {
    high: "High Priority",
    medium: "Medium Priority",
    low: "Low Priority",
  },
  /** How an insufficient answer was graded. */
  evaluation: {
    incorrect: "Incorrect",
    incomplete: "Incomplete",
    insufficient: "Insufficient",
    satisfactory: "Satisfactory",
  },
  item: {
    select: (topic: string) => `Select ${topic}`,
    learnedOn: (date: string) => `Learned on ${date}`,
    markLearned: "Mark as learned",
    practice: "Practice this topic",
    practiceLabel: (topic: string) => `Practice "${topic}"`,
    practiceQuotaExhausted:
      "You've used all your study sessions for now. Check the Study page for when more open up.",
    markLearnedShort: "Mark learned",
    markLearnedLabel: (topic: string) => `Mark "${topic}" as learned`,
    deleteLabel: (topic: string) => `Delete "${topic}"`,
    showMore: "Show more",
    showLess: "Show less",
    addedOn: (date: string) => `Added ${date}`,
    reactivate: "Reactivate",
    deleteTitle: "Delete review item?",
    deleteDescription: (topic: string) =>
      `Delete "${topic}" from your study backlog? This cannot be undone.`,
  },
  weakAnswer: {
    question: "Question",
    yourAnswer: "Your answer",
    feedback: "Feedback",
    deleteTitle: "Delete this answer?",
    deleteDescription: (topic: string) =>
      `Delete this weak answer from "${topic}"? This cannot be undone.`,
  },
  history: {
    title: "Previous review sessions",
    /** Completes the panel toggle's "Show …" / "Hide …". */
    toggleLabel: "previous review sessions",
    loading: "Loading sessions…",
    errorTitle: "Sessions didn't load",
    errorFallback: "Failed to load previous sessions",
    loadMoreFailed: "Failed to load more sessions",
    emptyTitle: "No previous review sessions",
    emptyDescription: "Complete a review session to build your history.",
    loadMore: "Load more",
    untitled: "Untitled session",
    completed: "Completed",
    deleteAriaLabel: "Delete review session",
    deleteTitle: "Delete this review session?",
    deleteDescription:
      "This will permanently delete this review session. This cannot be undone.",
  },
  session: {
    errorTitle: "We couldn't load this session",
    opening: "Opening session…",
    loading: "Loading session…",
  },
  transcript: {
    title: "Session results",
    loading: "Loading transcript…",
    errorTitle: "The transcript didn't load",
    errorFallback: "Failed to load transcript",
    heading: "Session transcript",
    emptyTitle: "No transcript available",
    emptyDescription: "This session has no stored Q&A turns.",
    markedLearned: "Marked as learned",
    keptActive: "Kept active",
  },
  /** Toasts after deleting or changing topics, answers and sessions. */
  toasts: {
    topicDeleted: "Topic deleted",
    topicDeleteFailed: "Failed to delete topic",
    answerDeleted: "Answer deleted",
    answerDeleteFailed: "Failed to delete answer",
    sessionDeleted: "Session deleted",
    sessionDeleteFailed: "Failed to delete session",
    markedLearned: "Topic marked as learned",
    markLearnedFailed: "Failed to mark topic as learned",
    reactivated: "Topic reactivated",
    reactivateFailed: "Failed to reactivate topic",
  },
};

export type StudyMessages = typeof study;
