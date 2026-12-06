/**
 * Index of the rendered block where the interviewer's question starts.
 *
 * An AI turn usually opens with feedback on the previous answer and then asks
 * the next question, so the question starts at the first block that asks
 * something. With no "?" anywhere (an imperative prompt such as "Walk me
 * through…"), the last block is the best guess.
 */
export function findQuestionStart(blockTexts: readonly string[]): number {
  const index = blockTexts.findIndex((text) => text.includes("?"));
  if (index !== -1) return index;
  return Math.max(blockTexts.length - 1, 0);
}
