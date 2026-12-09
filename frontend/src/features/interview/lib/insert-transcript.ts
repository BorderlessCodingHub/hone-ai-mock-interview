import { findCodeBlocks, type TextEdit } from "./code-answer";

/** Where the caret (or selection) was in the draft, as textarea offsets. */
export type DraftSelection = { start: number; end: number };

/**
 * Where an accepted voice transcript goes in the draft: at the caret
 * (replacing a selection) when there is one, otherwise at the end, with a
 * space or line break on either side only where the text would otherwise run
 * into its neighbours.
 *
 * Code blocks stay intact: a caret inside a fenced block (its fence lines
 * included) puts the transcript on a line after the block, closing the block
 * first when it was left open; a caret at the very start of an opening fence
 * puts it on a line before the block; a selection touching a block is not
 * replaced (the transcript goes where the selection ends).
 */
export function insertTranscript(
  draft: string,
  transcript: string,
  selection: DraftSelection | null,
): TextEdit {
  const text = transcript.trim();
  const clamp = (position: number) =>
    Math.min(Math.max(position, 0), draft.length);
  const end = clamp(selection?.end ?? draft.length);
  let start = Math.min(clamp(selection?.start ?? end), end);

  const blocks = findCodeBlocks(draft);
  if (blocks.some((block) => start < block.end && end > block.start)) {
    start = end;
  }

  const edit = (
    from: number,
    to: number,
    prefix: string,
    suffix: string,
  ): TextEdit => {
    const caret = from + prefix.length + text.length;
    return {
      start: from,
      end: to,
      text: `${prefix}${text}${suffix}`,
      selectionStart: caret,
      selectionEnd: caret,
    };
  };

  if (start === end) {
    const block = blocks.find((b) => b.start < end && end <= b.end);
    if (block) {
      const close = block.closed ? "" : `\n${block.fence}`;
      return edit(block.end, block.end, `${close}\n`, "");
    }
    if (blocks.some((b) => b.start === end)) {
      return edit(end, end, "", "\n");
    }
  }

  const before = draft.slice(0, start);
  const after = draft.slice(end);
  const prefix = before && !/\s$/.test(before) ? " " : "";
  const suffix = after && !/^\s/.test(after) ? " " : "";
  return edit(start, end, prefix, suffix);
}
