/** True when the block reads as a question: its text ends with "?". */
function endsWithQuestion(text: string): boolean {
  return /\?["'”’»)*_\s]*$/.test(text);
}

/**
 * A rendered block of the interviewer's message: its prose text (inline code
 * left out), or a code block.
 */
export type QuestionBlock = string | { text: string; isCode: boolean };

function isCodeBlock(block: QuestionBlock): boolean {
  return typeof block !== "string" && block.isCode;
}

function textOf(block: QuestionBlock): string {
  return typeof block === "string" ? block : block.text;
}

/**
 * Index of the rendered block where the interviewer's question starts.
 *
 * The interviewer is prompted for a few sentences of feedback followed by one
 * focused question, so the question is the LAST block that asks something: a
 * rhetorical "?" in the feedback before it never wins. When the blocks just
 * before it are themselves questions (a question split over paragraphs), the
 * card starts at the first of that run. A trailing hint without "?" ("Take
 * your time.") is ignored. Code blocks never count as the question (a "?"
 * there is an operator, not a question). With no "?" anywhere (an imperative
 * prompt such as "Walk me through…"), the last prose block is the best guess;
 * the last block only when the message is nothing but code.
 */
export function findQuestionStart(blocks: readonly QuestionBlock[]): number {
  const asks = (block: QuestionBlock) =>
    !isCodeBlock(block) && textOf(block).includes("?");
  let index = blocks.findLastIndex(asks);
  if (index === -1) {
    const lastProse = blocks.findLastIndex((block) => !isCodeBlock(block));
    return lastProse !== -1 ? lastProse : Math.max(blocks.length - 1, 0);
  }
  while (
    index > 0 &&
    !isCodeBlock(blocks[index - 1]) &&
    endsWithQuestion(textOf(blocks[index - 1]))
  )
    index -= 1;
  return index;
}
