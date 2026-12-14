import { formatDate } from "../../app-locale/lib/format";
import type { AppLocale } from "@/features/app-locale/app-locale";
import type { FeedbackMessages } from "@/features/app-locale/messages/en/feedback";
import type { SessionSummary } from "@/types/interview";

const TIME: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

export type SessionTitle = {
  /** What the item is, e.g. "Mock interview · Mid". */
  title: string;
  /** Short date for the collapsed phone row: "Dec 9". */
  date: string;
  /** Short line for the list: "Dec 9 · 2:32 PM · 6 questions". */
  subtitle: string;
  /** Full date and time for the detail header: "Dec 9, 2026, 2:32 PM". */
  fullDate: string;
  /** "6 questions", or "" when the session has no turn count. */
  questions: string;
  /** Resume line: "Resume: maya-okafor-cv.pdf"; "" without a name. */
  resumeLine: string;
};

/**
 * Builds the self-explanatory title and subtitle of a finished interview
 * from fields the sessions list already returns (level, createdAt,
 * turnCount, resumeName). The year is left out of the list date when the
 * session is from the current year (`now` is injectable for tests).
 */
export function buildSessionTitle(
  session: Pick<
    SessionSummary,
    "level" | "createdAt" | "turnCount" | "resumeName"
  >,
  t: FeedbackMessages,
  locale: AppLocale,
  now: Date = new Date(),
): SessionTitle {
  const created = new Date(session.createdAt);
  const sameYear =
    !Number.isNaN(created.getTime()) &&
    created.getFullYear() === now.getFullYear();

  const day = formatDate(
    locale,
    created,
    sameYear
      ? { day: "numeric", month: "short" }
      : { day: "numeric", month: "short", year: "numeric" },
  );
  const time = formatDate(locale, created, TIME);
  const questions =
    session.turnCount > 0 ? t.session.questions(session.turnCount) : "";

  const fullDate = [formatDate(locale, created, { dateStyle: "medium" }), time]
    .filter(Boolean)
    .join(", ");

  return {
    title: t.session.title(t.levels[session.level]),
    date: day,
    subtitle: [day, time, questions].filter(Boolean).join(" · "),
    fullDate,
    questions,
    resumeLine: session.resumeName
      ? t.session.resumeLine(session.resumeName)
      : "",
  };
}
