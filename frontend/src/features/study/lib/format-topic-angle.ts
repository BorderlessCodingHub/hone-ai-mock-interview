export function formatTopicAngleLabel(
  topic: string,
  angle?: string | null,
): string {
  const trimmedAngle = angle?.trim();
  if (!trimmedAngle) {
    return topic;
  }
  return `${topic} — ${trimmedAngle}`;
}

/**
 * Sentence case for AI-generated labels that arrive all lowercase
 * ("estratégia de testes" → "Estratégia de testes"). Only the first letter is
 * touched, so acronyms and casing inside the text ("sse vs WebSocket") stay as
 * written. Leading/trailing whitespace is trimmed and inner runs collapsed.
 */
export function toSentenceCase(text: string | null | undefined): string {
  const normalized = text?.replace(/\s+/g, " ").trim() ?? "";
  if (!normalized) return "";
  const [first] = normalized;
  return first.toLocaleUpperCase() + normalized.slice(first.length);
}

const normalizeLabel = (text: string) =>
  text.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, " ").trim();

/** normalizeLabel that also ignores accents ("Domínio" = "dominio"). */
const foldLabel = (text: string) =>
  normalizeLabel(text).normalize("NFD").replace(/\p{Diacritic}/gu, "");

/**
 * The theme label shown above a study card, or undefined when there is none
 * or it only repeats the card title (case- and accent-insensitive), e.g. theme
 * "Modelagem de domínio" over the title "Modelagem de domínio".
 */
export function getVisibleThemeLabel(
  themeLabel: string | null | undefined,
  title: string,
): string | undefined {
  if (!themeLabel?.trim()) return undefined;
  return foldLabel(themeLabel) === foldLabel(title) ? undefined : themeLabel;
}

/**
 * Labels for the topic learning loop: the topic is the heading and the angle,
 * the facet that exposed the gap, is what to reinforce. No reinforce line
 * when the angle is empty or just repeats the topic.
 */
export function getTopicLoopLabels(
  topic: string,
  angle?: string | null,
): { title: string; reinforce: string | null } {
  const topicLabel = toSentenceCase(topic);
  const angleLabel = toSentenceCase(angle);
  if (!topicLabel) return { title: angleLabel, reinforce: null };
  if (!angleLabel || normalizeLabel(angleLabel) === normalizeLabel(topicLabel)) {
    return { title: topicLabel, reinforce: null };
  }
  return { title: topicLabel, reinforce: angleLabel };
}

/**
 * Card labels for a study topic: the angle is the title and the broader topic
 * becomes a small eyebrow above it. Without an angle the topic is the title.
 */
export function getTopicCardLabels(
  topic: string,
  angle?: string | null,
): { eyebrow: string | null; title: string } {
  const title = toSentenceCase(angle);
  if (!title) {
    return { eyebrow: null, title: toSentenceCase(topic) };
  }
  return { eyebrow: toSentenceCase(topic) || null, title };
}
