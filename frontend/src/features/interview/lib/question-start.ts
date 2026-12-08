/** True when the block reads as a question: its text ends with "?". */
function endsWithQuestion(text: string): boolean {
  return /\?["'”’»)*_\s]*$/.test(text);
}

/**
 * Index of the rendered block where the interviewer's question starts.
 *
 * The interviewer is prompted for a few sentences of feedback followed by one
 * focused question, so the question is the LAST block that asks something: a
 * rhetorical "?" in the feedback before it never wins. When the blocks just
 * before it are themselves questions (a question split over paragraphs), the
 * card starts at the first of that run. A trailing hint without "?" ("Take
 * your time.") is ignored. With no "?" anywhere (an imperative prompt such as
 * "Walk me through…"), the last block is the best guess.
 */
export function findQuestionStart(blockTexts: readonly string[]): number {
  let index = blockTexts.findLastIndex((text) => text.includes("?"));
  if (index === -1) return Math.max(blockTexts.length - 1, 0);
  while (index > 0 && endsWithQuestion(blockTexts[index - 1])) index -= 1;
  return index;
}
