/** English copy for the `dashboard` namespace. See ../../README.md. */
export const dashboard = {
  tabs: {
    overview: "Overview",
    feedback: "Feedback",
  },
  sectionsLabel: "Dashboard sections",
  loadError: "We couldn't load your dashboard",
  hero: {
    eyebrow: "Your interview practice",
    greeting: (name: string) => `Welcome back, ${name}.`,
    greetingNoName: "Welcome back.",
    description:
      "Upload your resume and run AI mock interviews. Review items appear after you finish a session.",
    startPractice: "Start practice",
    viewFeedback: "View feedback",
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
    emptyDescription: "Complete an interview to reveal topics worth revisiting.",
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
