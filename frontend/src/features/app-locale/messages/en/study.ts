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
    emptyActiveTitle: "Your study topics show up here",
    emptyActiveDescription:
      "Hone creates topics from the weak points in your interviews. Do an interview and they will show up here.",
    goToPractice: "Start interview",
    emptyLearnedTitle: "No learned topics yet",
    emptyLearnedDescription: "Topics you mark as learned move here.",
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
  /** The 5-step study roadmap of one topic (/study/topic/[id]). */
  roadmap: {
    study: "Study",
    studyLabel: (topic: string) => `Study "${topic}"`,
    back: "Back to Study",
    eyebrow: "Study roadmap",
    intro:
      "A suggested way to study: first watch, understand and take notes, then do it on your own.",
    progress: (done: number, total: number) => `${done} of ${total}`,
    progressLabel: (done: number, total: number) =>
      `${done} of ${total} steps done`,
    allDone: "All steps done. Nice work.",
    markDone: (step: string) => `Mark "${step}" as done`,
    notFoundTitle: "We couldn't find this topic",
    notFoundDescription:
      "It may have been deleted. Go back to Study to pick another one.",
    loadError: "We couldn't load this topic",
    learnedBadge: "Learned",
    card: {
      progress: (done: number, total: number) => `Roadmap ${done}/${total}`,
      progressLabel: (done: number, total: number) =>
        `Study roadmap: ${done} of ${total} steps done`,
      notes: "Your notes",
    },
    steps: {
      watch: {
        title: "Watch",
        description:
          "Find a short video or article that explains the topic. These searches open in a new tab.",
        youtube: "Search on YouTube",
        google: "Search on Google",
        newTab: "(opens in a new tab)",
      },
      understand: {
        title: "Understand",
        description: "While you watch, look for the answer to these questions:",
        whatIsIt: "What is it?",
        whyExists: "Why does it exist? What problem does it solve?",
        whenNot: "When should you NOT use it?",
        context: "Why it came up in your interview",
      },
      notes: {
        title: "Take notes",
        description: "In your own words. Saved to your account as you type.",
        definition: "Definition in one sentence",
        example: "An example from your work",
        tradeOff: "The main trade-off",
        saving: "Saving…",
        saved: "Saved",
        notSaved: "Not saved",
        saveFailed: "Not saved yet. Your notes are kept on this device.",
        saveFailedNoBackup:
          "Couldn't save your notes. Copy them somewhere safe.",
        saveFailedFallback: "Please try again.",
        retry: "Try again",
      },
      alone: {
        title: "Do it on your own",
        description: "Explain it out loud in 60 seconds, without looking.",
        start: "Start 60 s",
        reset: "Reset",
        running: (seconds: number) => `${seconds} s left`,
        timeUp: "Time's up. How did it go?",
        tip: "Tip: start with the answer, then the context.",
      },
      practice: {
        title: "Practice on Hone",
        description:
          "A short review session on this topic. When it feels solid, mark it as learned.",
      },
    },
  },
  flashcards: {
    entry: {
      title: "Review flashcards",
      description:
        "Quick recall of your study topics, from your interviews and your notes.",
      due: (count: number) =>
        count === 1 ? "1 card for today" : `${count} cards for today`,
      allDone: "All reviewed for today",
      open: "Review",
      openLabel: (count: number) => `Review flashcards, ${count} due today`,
    },
    title: "Flashcards",
    back: "Back to Study",
    progress: (current: number, total: number) => `${current} of ${total}`,
    progressLabel: (done: number, total: number) =>
      `${done} of ${total} cards reviewed`,
    types: {
      auto: "Automatic",
      definition: "Definition",
      example: "Example",
      trade_off: "Trade-off",
    },
    front: {
      auto: (topic: string) => `${topic}: what was missing from your answer?`,
      definition: (topic: string) => `What is ${topic}?`,
      example: (topic: string) => `Give an example of ${topic}`,
      trade_off: (topic: string) => `When NOT to use ${topic}?`,
    },
    backLabel: {
      auto: "From your interview",
      definition: "Your note",
      example: "Your note",
      trade_off: "Your note",
    },
    flip: "Flip",
    flipLabel: "Flip the card to see the answer",
    tapToFlip: "Try to answer, then flip the card.",
    remembered: "Remembered",
    forgot: "Didn't remember",
    swipeHint: "Swipe right if you remembered, left if you didn't.",
    keyboardHint: "Space flips · 1 didn't remember · 2 remembered",
    nice: "Nice!",
    saveFailed: "We couldn't save this answer",
    summary: {
      title: "Session complete",
      reviewed: "Reviewed",
      remembered: "Remembered",
      forgot: "To review again",
      nextReview: (when: string) => `Next review: ${when}`,
      backToStudy: "Back to Study",
    },
    when: {
      today: "later today",
      tomorrow: "tomorrow",
      inDays: (days: number) => `in ${days} days`,
    },
    allDone: {
      title: "All reviewed for today",
      description: "Your cards will be back when it's time to review them.",
    },
    empty: {
      title: "No flashcards yet",
      description:
        "Each topic to study from your interviews becomes a flashcard here. Write your notes in a topic's roadmap to add cards in your own words.",
      action: "Go to Study",
    },
    nudge: {
      text: "Write your notes in the roadmap to create cards in your own words.",
      action: "Go to Study",
    },
    loadError: "We couldn't load your flashcards",
  },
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
