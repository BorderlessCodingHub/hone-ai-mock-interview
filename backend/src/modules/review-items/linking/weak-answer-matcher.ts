/**
 * Matches review items ("topics to study") to the weak answers of the same
 * interview. Both come from separate model calls, so the match is
 * deliberately strict: a missing link only hides the interviewer question
 * on the study card, a wrong one shows the user the wrong question. When in
 * doubt, nothing is linked.
 *
 * 1. By question: the review item records the interviewer question that
 *    exposed the gap and the weak answer records the question it grades,
 *    both verbatim from the transcript. Equal questions (after normalizing
 *    case, accents and punctuation), or nearly equal wording, link.
 * 2. By topic, only for items without a recorded question (older items):
 *    the topic label must be the same AND be the only item and the only
 *    weak answer of that interview with that label.
 */

export type MatchableReviewItem = {
  id: string;
  sessionId: string | null;
  topic: string;
  sourceQuestion: string | null;
};

export type MatchableWeakAnswer = {
  id: string;
  sessionId: string | null;
  question: string;
  topic: string;
};

/** Token overlap needed for two questions worded slightly differently. */
export const QUESTION_SIMILARITY_THRESHOLD = 0.85;
/** Shorter questions must match exactly (too few words to compare). */
const MIN_TOKENS_FOR_FUZZY = 5;

export function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function tokens(value: string): string[] {
  return normalizeForMatch(value).split(" ").filter(Boolean);
}

/** 1 for the same question, near 1 for slightly different wording, else lower. */
export function questionSimilarity(a: string, b: string): number {
  const na = normalizeForMatch(a);
  const nb = normalizeForMatch(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ta = tokens(a);
  const tb = tokens(b);
  if (Math.min(ta.length, tb.length) < MIN_TOKENS_FOR_FUZZY) return 0;
  const setB = new Set(tb);
  const shared = new Set(ta.filter((token) => setB.has(token))).size;
  // Dice coefficient over distinct tokens.
  return (2 * shared) / (new Set(ta).size + setB.size);
}

function matchByQuestion<W extends MatchableWeakAnswer>(
  question: string,
  candidates: W[],
): W | null {
  let best: W | null = null;
  let bestScore = 0;
  let tie = false;
  for (const candidate of candidates) {
    const score = questionSimilarity(question, candidate.question);
    if (score < QUESTION_SIMILARITY_THRESHOLD) continue;
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
      tie = false;
    } else if (score === bestScore) {
      tie = true;
    }
  }
  return tie ? null : best;
}

/**
 * The weak answer of each item, by item id. Items and weak answers of
 * different interviews never match; items without an interview are skipped.
 * `allItems` is every item of those interviews (linked or not), so the topic
 * fallback can tell whether a label is unique; it defaults to `items`.
 */
export function matchWeakAnswers<W extends MatchableWeakAnswer>(
  items: MatchableReviewItem[],
  weakAnswers: W[],
  allItems: MatchableReviewItem[] = items,
): Map<string, W> {
  const answersBySession = new Map<string, W[]>();
  for (const answer of weakAnswers) {
    if (!answer.sessionId) continue;
    const list = answersBySession.get(answer.sessionId) ?? [];
    list.push(answer);
    answersBySession.set(answer.sessionId, list);
  }

  const topicCount = new Map<string, number>();
  for (const item of allItems) {
    if (!item.sessionId) continue;
    const key = `${item.sessionId}\u0000${normalizeForMatch(item.topic)}`;
    topicCount.set(key, (topicCount.get(key) ?? 0) + 1);
  }

  const result = new Map<string, W>();
  for (const item of items) {
    if (!item.sessionId) continue;
    const candidates = answersBySession.get(item.sessionId);
    if (!candidates || candidates.length === 0) continue;

    const question = item.sourceQuestion?.trim();
    if (question) {
      const match = matchByQuestion(question, candidates);
      if (match) result.set(item.id, match);
      // A recorded question that matches nothing means the gap did not come
      // from a weak answer: no topic guess.
      continue;
    }

    const topic = normalizeForMatch(item.topic);
    if (!topic) continue;
    if (topicCount.get(`${item.sessionId}\u0000${topic}`) !== 1) continue;
    const sameTopic = candidates.filter(
      (answer) => normalizeForMatch(answer.topic) === topic,
    );
    if (sameTopic.length === 1) result.set(item.id, sameTopic[0]!);
  }
  return result;
}
