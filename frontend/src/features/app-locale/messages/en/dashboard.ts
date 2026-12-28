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
    /** First visit: no interviews yet. */
    welcome: (name: string) => `Welcome, ${name}.`,
    welcomeNoName: "Welcome to Hone.",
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
        description: "Each interview leaves topics worth reviewing.",
      },
    },
  },
  progress: {
    ariaLabel: "Your progress",
    /** New user: one sketch of both cards instead of empty charts. */
    preview: {
      title: "Your progress shows up here",
      description:
        "Start your first interview and your data will appear here: the topics you learn and your weekly practice rhythm.",
      action: "Start your first interview",
    },
    study: {
      eyebrow: "Study",
      title: "Study progress",
      percentLabel: (percent: number) => `${percent}% of your topics learned`,
      learned: (count: number) => `${count} learned`,
      open: (count: number) => `${count} to study`,
      learnedThisMonth: (count: number) =>
        count === 0
          ? "None learned this month yet"
          : `${count} learned this month`,
      openByPriority: "Still to study, by priority",
      allLearned: "You've learned every topic so far. Nice work.",
      empty: "Topics to study show up here after each finished interview.",
      goToStudy: "Go to study",
    },
    rhythm: {
      eyebrow: "Practice",
      title: "Practice rhythm",
      finishedInRange: (count: number) =>
        `${count} ${count === 1 ? "interview" : "interviews"} finished in the last 6 weeks`,
      streak: (days: number) => `${days}-day streak`,
      noStreak: "No streak yet",
      keepStreak: "Practice today to keep it going.",
      startStreak: "Practice today to start one.",
      practicedToday: "You practiced today.",
      empty:
        "Your practice rhythm shows up here after your first finished interview.",
      chartLabel: "Interviews finished per week",
      thisWeek: "This week",
      weekOf: (date: string, count: number) =>
        `Week of ${date}: ${count} ${count === 1 ? "interview" : "interviews"}`,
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
      "Nothing to review right now. Your next interview may bring new topics.",
    /** No finished interview yet. */
    newTitle: "Topics to study show up here",
    newDescription:
      "Finish your first interview and Hone lists the points worth reviewing here.",
    startPractice: "Start interview",
  },
  sessions: {
    eyebrow: "Practice history",
    title: "Recent sessions",
    emptyTitle: "Your interviews show up here",
    emptyDescription:
      "Start your first interview and your history will fill in here.",
    startPractice: "Start interview",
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
