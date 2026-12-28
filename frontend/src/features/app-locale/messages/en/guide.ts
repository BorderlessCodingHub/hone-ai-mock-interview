/**
 * English copy for the `guide` namespace: the "How to do well" page and the
 * dashboard's get-started tips. Criterion names must match the feedback
 * rubric word for word.
 */
export const guide = {
  page: {
    eyebrow: "Interview guide",
    title: "How to do well in the interview",
    intro:
      "Every answer is evaluated on 5 points at the same time. Getting the concept right isn't enough: the interviewer wants to see how you think and what you've actually done.",
    criteriaNavLabel: "The 5 criteria",
    backToDashboard: "Back to dashboard",
  },
  card: {
    whatItIs: "What it is",
    question: "Question",
    weak: "Weak answer",
    strong: "Strong answer",
    tip: "Tip",
  },
  criteria: {
    answersTheQuestion: {
      name: "Answers the question",
      whatItIs:
        "You go straight to what was asked, without drifting to another topic.",
      question: "How would you speed up a slow API endpoint?",
      weak: "At my last company we had a microservices architecture running on Kubernetes, with lots of services, and the team used several languages…",
      strong:
        "I'd first measure where the time goes, then fix the biggest cost, which is usually the database: profile the request, add the missing index, cache what repeats.",
      tip: "Start with the answer, then add the context.",
    },
    evidenceAndImpact: {
      name: "Evidence and impact",
      whatItIs:
        "A real case of yours, with numbers: what you did and what changed because of it.",
      question: "Tell me about a performance problem you solved.",
      weak: "We improved the system's performance a lot.",
      strong:
        "I profiled our checkout API, found an N+1 query and replaced it with a single join. p95 latency went from 4.5 s to 50 ms.",
      tip: "Say what you did, in the first person, and the measured result.",
    },
    tradeOffs: {
      name: "Trade-offs",
      whatItIs: "Why this choice and not another, and what it cost.",
      question: "Why did you use Redis for caching?",
      weak: "Because Redis is fast and everybody uses it.",
      strong:
        "I chose Redis over an in-memory cache because we run 6 instances and needed one shared cache. The price was one more service to operate and about 1 ms of network per read.",
      tip: "“I chose X because…, the price was…”",
    },
    technicalDepth: {
      name: "Technical depth",
      whatItIs:
        "You understand how it works underneath, not only the name of the concept.",
      question: "What does a database index do?",
      weak: "It makes queries faster.",
      strong:
        "It's usually a B-tree on the column, so a lookup takes O(log n) instead of a full scan. It doesn't help when the filter matches most rows or wraps the column in a function, and every write pays to keep it updated.",
      tip: "Explain the mechanism and one case where it fails.",
    },
    structureAndClarity: {
      name: "Structure and clarity",
      whatItIs: "An organized answer that's easy to follow.",
      question: "Tell me about a disagreement with a teammate.",
      weak: "So, it was a complicated project, and there was this other developer, and we talked a lot, and in the end it kind of worked out, I think, after some time…",
      strong:
        "Situation: we disagreed on shipping a feature without tests. Task: I owned the release. Action: I proposed shipping behind a flag with tests for the payment path only. Result: we shipped on time with zero incidents.",
      tip: "Context → action → result, in 1–2 minutes. For behavioral questions, use STAR.",
    },
  },
  annotated: {
    title: "A strong answer, annotated",
    description:
      "Each part of this answer is tagged with the criterion it meets.",
    question: "Tell me about a time you improved the performance of a system.",
    legend: "Criterion",
    parts: {
      p1: "I cut our checkout API from 4.5 seconds to 50 ms by removing an N+1 query.",
      p2: "The checkout was slow, and abandonment was rising during sales.",
      p3: "I owned the investigation: I profiled the endpoint and found that the cart loaded each item with its own query.",
      p4: "The ORM ran one query per item, so a 30-item cart meant 31 round trips to Postgres.",
      p5: "I considered caching the cart, but rewrote it as a single join, because invalidating the cache on every price change was risky.",
      p6: "p95 dropped to 50 ms, and abandonment fell 12% in the next two weeks.",
    },
  },
  mistakes: {
    title: "Common mistakes",
    items: {
      nameOnly: {
        title: "Answering with just the concept's name",
        description:
          "“I'd use a cache.” Say how it works and why it fits this case.",
      },
      weDid: {
        title: "Saying “we did” without your role",
        description:
          "The interviewer is evaluating you. Say what you decided and did.",
      },
      skipping: {
        title: "Skipping the question",
        description:
          "Instead of “I don't know”, say “I don't know, but I'd approach it like this…” and reason out loud.",
      },
      rambling: {
        title: "Talking without a point",
        description:
          "Long answers without a conclusion hide what you know. Answer first, then explain.",
      },
    },
  },
  checklist: {
    title: "Before you start",
    description: "A quick check to read right before the interview.",
    items: {
      stories:
        "Pick 2 or 3 stories from your resume, each with a number that shows the result.",
      role: "For each story, know your role, the decision you made and why.",
      tradeOff: "Have one trade-off ready: what you chose, what you gave up.",
      answerFirst: "Open every answer with the direct answer.",
      unknown: "If you don't know, say so and show how you'd find out.",
    },
  },
  tips: {
    eyebrow: "Get started",
    title: "Five habits that raise your score",
    seeGuide: "How to do well",
    listLabel: "Interview tips",
    items: {
      answerFirst: "Start with the answer, then the context.",
      evidence: "Say what you did, with numbers.",
      tradeOffs: "Explain why A and not B.",
      unknown: "Don't know? Say “I'd approach it like this…”",
      star: "Behavioral question? Use STAR: situation, task, action, result.",
    },
  },
  practiceLink: "See how you'll be evaluated",
  /**
   * What the interviewer expects at each level. One source for practice
   * setup, the guide page and the dashboard. The bullets follow the level
   * bars in the backend interviewer and closing-feedback prompts.
   */
  levels: {
    title: "What the interviewer expects from you",
    sectionTitle: "What changes by level",
    sectionIntro:
      "The 5 criteria are the same at every level. What changes is how deep the interviewer goes and what counts as a strong answer.",
    showMore: "What they look for",
    /** Dashboard line, e.g. "Mid level: …". */
    dashboardPrefix: (level: string) => `${level} level:`,
    seeAll: "See every level",
    items: {
      entry: {
        sentence:
          "Focus on fundamentals and logic. Nobody expects you to know everything, but they do want to see how you think your way to a solution.",
        bullets: {
          first: "Fundamentals explained clearly, in your own words.",
          second: "Your reasoning step by step, even when you're not sure.",
          third: "If you get stuck, one hint is enough: use it and keep going.",
        },
      },
      mid: {
        sentence:
          "Train your autonomy. Show that you master your tools, anticipate edge cases and deliver solutions that last.",
        bullets: {
          first: "Concrete, real examples from your work, not theory.",
          second:
            "The reasons and trade-offs behind each decision, not just what you built.",
          third:
            "A vague answer gets a follow-up asking for a concrete example.",
        },
      },
      senior: {
        sentence:
          "Here the game is architecture and trade-offs. Practice defending your technical choices with clarity and business sense.",
        bullets: {
          first: "Trade-offs and risks raised on your own, before anyone asks.",
          second: "A sense of scale: what breaks as the system grows.",
          third:
            "The organizational side, such as getting buy-in from other teams.",
        },
      },
    },
  },
};

export type GuideMessages = typeof guide;
