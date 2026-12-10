import prisma from "@/infrastructure/database";
import type {
  ISourceLocaleReader,
  InterviewSessionLocaleInfo,
} from "@/modules/content-translation/protocols/source-locale-reader";
import type { InterviewLocale } from "@/shared";

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

export class SourceLocaleRepository implements ISourceLocaleReader {
  async findInterviewSessions(
    sessionIds: string[],
  ): Promise<Map<string, InterviewSessionLocaleInfo>> {
    if (sessionIds.length === 0) {
      return new Map();
    }

    const rows = await prisma.interviewSession.findMany({
      where: { id: { in: unique(sessionIds) } },
      select: { id: true, interviewLocale: true, isFinished: true },
    });

    return new Map(
      rows.map((row) => [
        row.id,
        { interviewLocale: row.interviewLocale, isFinished: row.isFinished },
      ]),
    );
  }

  async findReviewItemLocales(
    reviewItemIds: string[],
  ): Promise<Map<string, InterviewLocale>> {
    if (reviewItemIds.length === 0) {
      return new Map();
    }

    const rows = await prisma.reviewItem.findMany({
      where: { id: { in: unique(reviewItemIds) } },
      select: { id: true, session: { select: { interviewLocale: true } } },
    });

    const locales = new Map<string, InterviewLocale>();
    for (const row of rows) {
      if (row.session) {
        locales.set(row.id, row.session.interviewLocale);
      }
    }
    return locales;
  }

  async findReviewSessionTopicLocales(
    reviewSessionIds: string[],
  ): Promise<Map<string, InterviewLocale>> {
    if (reviewSessionIds.length === 0) {
      return new Map();
    }

    const rows = await prisma.reviewSessionItem.findMany({
      where: { reviewSessionId: { in: unique(reviewSessionIds) } },
      select: {
        reviewSessionId: true,
        reviewItem: {
          select: { session: { select: { interviewLocale: true } } },
        },
      },
    });

    // review session id → its items' locales (null = unknown)
    const seen = new Map<string, Set<InterviewLocale | null>>();
    for (const row of rows) {
      const locales = seen.get(row.reviewSessionId) ?? new Set();
      locales.add(row.reviewItem?.session?.interviewLocale ?? null);
      seen.set(row.reviewSessionId, locales);
    }

    const result = new Map<string, InterviewLocale>();
    for (const [reviewSessionId, locales] of seen) {
      const [only] = [...locales];
      if (locales.size === 1 && only) {
        result.set(reviewSessionId, only);
      }
    }
    return result;
  }
}
