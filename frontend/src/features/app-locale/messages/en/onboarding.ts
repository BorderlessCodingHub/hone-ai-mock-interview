/**
 * English copy for the `onboarding` namespace (dashboard tour). Step titles
 * for the sidebar links reuse `t.shell.nav`. See ../../README.md.
 */
export const onboarding = {
  steps: {
    welcome: {
      title: "Welcome to Hone",
      content:
        "Here's a 30-second look at how to run mock interviews and turn feedback into a study plan.",
    },
    startPractice: {
      title: "Start a mock interview",
      content:
        "Upload your resume once, then start practice sessions here. Questions are tailored to your resume and the level you pick — Entry, Mid, or Senior.",
    },
    stats: {
      title: "Track your progress",
      content:
        "Your completed and active sessions, review backlog size, and highest level reached all live here.",
    },
    reviewItems: {
      title: "Your study backlog",
      content:
        "After each session, weak spots turn into review items here so you know exactly what to revisit.",
    },
    sessions: {
      title: "Session history",
      content:
        "Every past interview is listed here so you can reopen its feedback anytime.",
    },
    navPractice:
      "Pick a level — Entry, Mid, or Senior — and start a new mock interview from here anytime.",
    navFeedback:
      "Read the closing feedback from every mock interview you've finished.",
    navStudy:
      "Work through your review items one topic at a time until you've closed each knowledge gap.",
    navResumes:
      "Upload and manage the resumes Hone uses to tailor your interview questions.",
    mobileNav: {
      title: "Navigation",
      content:
        "Practice, Study, and Feedback are one tap away down here. More opens Resumes, Profile, and everything else.",
    },
    done: {
      title: "You're all set",
      content: "That's the whole app. Good luck with your practice!",
    },
  },
  /** Tour buttons. `{current}` / `{total}` are filled in by react-joyride. */
  buttons: {
    back: "Back",
    close: "Close",
    last: "Done",
    next: "Next",
    nextWithProgress: "Next ({current}/{total})",
    skip: "Skip tour",
  },
};

export type OnboardingMessages = typeof onboarding;
