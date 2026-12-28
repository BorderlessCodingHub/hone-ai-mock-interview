/** English copy for the `dashboard` namespace. See ../../README.md. */
export const dashboard = {
  tabs: {
    overview: "Overview",
    feedback: "Feedback",
  },
  sectionsLabel: "Dashboard sections",
  loadError: "We couldn't load your dashboard",
  hero: {
    greeting: (name: string) => `Welcome back, ${name}.`,
    greetingNoName: "Welcome back.",
  },
  nextStep: {
    eyebrow: "Your next step",
    uploadResume: {
      title: "Upload your resume",
      reason: "Every interview is built from your resume, so it comes first.",
      action: "Upload resume",
    },
    resumeProcessing: {
      title: "Your resume is almost ready",
      reason:
        "We're reading it now. You can start an interview once it's ready.",
      action: "View resumes",
    },
    continueInterview: {
      title: "Pick up where you left off",
      reason: (answered: number, total: number, level: string) =>
        `${answered} of ${total} ${total === 1 ? "question" : "questions"} answered · ${level} level.`,
      action: "Continue interview",
    },
    studyTopic: {
      title: (topic: string) => `Practice “${topic}”`,
      reason:
        "A high-priority topic from your interviews. A short review session helps it stick.",
      action: "Practice this topic",
      quotaExhausted: "See your study plan",
    },
    startInterview: {
      title: "Start a new interview",
      reason: "A few interviews a week is enough to see real progress.",
      action: "Start interview",
    },
    firstInterview: {
      title: "Run your first mock interview",
      reason: "Pick a level and how many questions you want to answer.",
      action: "Start interview",
    },
    newInterview: "New interview",
    continueInterviewShort: "Continue interview",
    viewFeedback: "View feedback",
  },
  explainer: {
    title: "How Hone works",
    steps: {
      resume: {
        title: "Upload your resume",
        description: "The interviewer asks about your real experience.",
      },
      interview: {
        title: "Do a mock interview",
        description: "Answer by text or voice, at the level you're aiming for.",
      },
      study: {
        title: "Study what came up",
        description:
          "Each interview leaves topics to review, and your progress shows here.",
      },
    },
  },
  stats: {
    ariaLabel: "Interview activity summary",
    completed: {
      label: "Sessions completed",
      sub: "Finished mock interviews",
    },
    active: {
      label: "Active sessions",
      sub: "In progress",
    },
    review: {
      label: "Review items",
      sub: "Topics in your backlog",
    },
    level: {
      label: "Highest level",
      sub: "Among completed sessions",
    },
  },
  /** Display labels for the interview level values sent by the API. */
  levels: {
    entry: "Entry",
    mid: "Mid",
    senior: "Senior",
  },
  reviewItems: {
    eyebrow: "Feedback",
    title: "Review backlog",
    description: "Topics identified after your mock interviews.",
    emptyTitle: "Your review backlog is clear",
    emptyDescription:
      "Complete an interview to reveal topics worth revisiting.",
    startPractice: "Start practice",
  },
  sessions: {
    eyebrow: "Practice history",
    title: "Recent sessions",
    emptyTitle: "No sessions yet",
    emptyDescription: "Start a mock interview to build your practice history.",
    startPractice: "Start practice",
    listLabel: "Recent interview sessions and their progress",
    columns: {
      date: "Date",
      level: "Level",
      progress: "Progress",
      status: "Status",
      action: "Action",
    },
    finished: "Finished",
    active: "Active",
    /** Follows "3 / 5" in the progress cell. */
    turns: "turns",
    viewHistory: "View history",
    continue: "Continue",
  },
  /** Show/hide toggle for side panels on phones (components/app). */
  panelToggle: {
    show: "Show",
    hide: "Hide",
    /** Accessible name, e.g. "Show practice settings". */
    showLabel: (label: string) => `Show ${label}`,
    hideLabel: (label: string) => `Hide ${label}`,
  },
};

export type DashboardMessages = typeof dashboard;
