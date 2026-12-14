/**
 * English copy for the `onboarding` namespace (first-run flow and dashboard
 * tour). See ../../README.md.
 */
export const onboarding = {
  steps: {
    welcome: {
      title: "Welcome to Hone",
      content:
        "Here's a 30-second look at how to run mock interviews and turn feedback into a study plan.",
    },
    uploadResume: {
      title: "First, upload your resume",
      content:
        "Go to Resumes (under More, or in the sidebar) and upload a PDF. Hone reads it and marks it Ready: your interview questions are based on it.",
    },
    startPractice: {
      title: "Then, start a mock interview",
      content:
        "Open Practice, pick the resume you uploaded, the language and level you want (Entry, Mid or Senior), then tap Start New Practice.",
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
  /** "How it works" stories before the questionnaire (and from How to use). */
  stories: {
    label: "How Hone works",
    /** "Story 2 of 3" */
    position: (current: number, total: number) =>
      `Story ${current} of ${total}`,
    close: "Close",
    next: "Next",
    previous: "Previous",
    pause: "Pause",
    play: "Play",
    gotIt: "Got it",
    redoProfile: "Redo my answers",
    hint: "Tap to continue · hold to pause",
    loading: "Loading video",
    practice: {
      title: "Practice out loud, anywhere",
      body: "Answer by voice or text on your phone. The AI interviewer follows up like a real one.",
      videoLabel: "Someone practicing interview answers out loud on a phone",
    },
    tailored: {
      title: "Questions made for your résumé",
      body: "Upload your CV and Hone reads it with the job you want, then asks what a real interviewer would.",
      videoLabel:
        "The Hone app on a phone: Maya answers a question and the interviewer follows up",
    },
    feedback: {
      title: "Feedback on every interview",
      body: "After each session: what went well, what to work on, and why.",
      videoLabel:
        "The feedback screen scrolling through strengths, things to work on and topics",
    },
    study: {
      title: "Weak spots become a study list",
      body: "Topics to review from each interview, ready to study and practice again.",
      videoLabel:
        "The study screen with topics to review and buttons to practice them",
    },
  },
  /** First-run questionnaire, one question per screen. */
  quiz: {
    label: "Set up your practice",
    /** "Question 2 of 6" */
    progress: (current: number, total: number) =>
      `Question ${current} of ${total}`,
    back: "Back",
    close: "Close and go to the dashboard",
    skip: "Skip",
    continue: "Continue",
    multiHint: "Pick all that apply",
    role: {
      title: "What role are you interviewing for?",
      subtitle: "We'll tune the questions to it.",
      options: {
        frontend: "Frontend",
        backend: "Backend",
        fullstack: "Full-stack",
        mobile: "Mobile",
        data: "Data / AI",
        devops: "DevOps / Cloud",
        other: "Something else",
      },
    },
    seniority: {
      title: "What's your level?",
      subtitle: "Sets how deep the follow-ups go.",
      options: {
        junior: "Intern / Junior",
        mid: "Mid-level",
        senior: "Senior",
        staff: "Staff+",
      },
      hints: {
        junior: "Fundamentals and your first projects",
        mid: "Owning features end to end",
        senior: "Design, trade-offs and leading",
        staff: "Architecture and cross-team impact",
      },
    },
    stack: {
      title: "What's your main stack?",
      subtitle: "Pick the tools you want to be asked about.",
      options: {
        react: "React",
        angular: "Angular",
        vue: "Vue",
        node: "Node.js",
        typescript: "TypeScript",
        java: "Java",
        python: "Python",
        go: "Go",
        dotnet: ".NET / C#",
        php: "PHP",
        ruby: "Ruby",
        kotlin: "Kotlin",
        swift: "Swift",
        flutter: "Flutter",
        sql: "SQL",
        aws: "AWS",
      },
    },
    goal: {
      title: "What's your goal right now?",
      subtitle: "We'll keep your plan focused on it.",
      options: {
        firstJob: "Land my first job",
        switchCompany: "Switch companies",
        promotion: "Get promoted",
        abroad: "Interview abroad, in English",
        sharpen: "Just sharpen my skills",
      },
    },
    timing: {
      title: "When is your next interview?",
      subtitle: "Sets the pace of your plan.",
      options: {
        week: "This week",
        month: "This month",
        quarter: "In 1–3 months",
        none: "No date yet",
      },
    },
    language: {
      title: "Which language will you interview in?",
      subtitle: "Your mock interviews will be in it.",
      options: {
        pt: "Portuguese",
        en: "English",
      },
      confidenceTitle: "How confident do you feel interviewing in it?",
      confidence: {
        low: "Still nervous",
        medium: "Getting there",
        high: "Confident",
      },
    },
  },
  /** The plan after the questionnaire. */
  plan: {
    eyebrow: "Your plan",
    title: (name: string) => `You're set, ${name}`,
    titleNoName: "You're all set",
    subtitle:
      "Here's how Hone will work for you. You can change it anytime from your Profile.",
    focusLabel: "Focus",
    /** "Senior Backend interviews" */
    focus: (level: string, role: string) => `${level} ${role} interviews`,
    focusAny: "Technical interviews at your level",
    levelLabel: "Practice level",
    rhythmLabel: "Rhythm",
    rhythm: {
      daily: "One short session a day until the interview",
      threePerWeek: "Three sessions a week",
      twoPerWeek: "Two sessions a week",
      weekly: "One session a week to stay sharp",
    },
    languageLabel: "Interview language",
    warmUp: "Start with shorter sessions to warm up",
    stackLabel: "Stack",
    goalLabel: "Goal",
    start: "Start my first practice",
    /** The button when no resume is uploaded yet: it opens Resumes. */
    startWithUpload: "Upload my resume to start",
    firstStepLabel: "First step",
    firstStep:
      "Upload your resume (PDF) in Resumes: your questions are based on it.",
    explore: "Explore the dashboard",
  },
  /** Profile card to reopen the questionnaire and the stories. */
  profileCard: {
    title: "Your practice preferences",
    empty: "Tell Hone your role, level and goal to tailor your practice.",
    redo: "Redo my answers",
    replay: "Replay how it works",
  },
  /** The dashboard tour, played as stories (titles and text in `steps`). */
  tour: {
    label: "Hone tour",
    done: "Go to my dashboard",
    videoLabels: {
      welcome:
        "The Hone dashboard on a phone, from the welcome card to the progress cards",
      uploadResume:
        "Choosing a PDF on the Resumes page and uploading it, until it shows Ready and Active",
      startPractice:
        "Opening Practice, picking the resume and the level, then tapping Start New Practice and getting the first question",
      stats: "The progress cards on the dashboard",
      reviewItems: "The review backlog on the dashboard",
      sessions: "Recent sessions on the dashboard, then one of them opened",
      mobileNav:
        "The tab bar at the bottom: Practice, Study, Feedback and More",
    },
  },
};

export type OnboardingMessages = typeof onboarding;
