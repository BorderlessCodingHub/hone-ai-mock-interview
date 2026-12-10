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
