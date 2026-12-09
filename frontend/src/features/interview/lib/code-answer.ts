/** One indentation step inserted by Tab inside a code block. */
export const CODE_INDENT = "  ";

/**
 * A replacement of `value.slice(start, end)` by `text`, plus where the
 * selection lands afterwards (offsets in the new value).
 */
export type TextEdit = {
  start: number;
  end: number;
  text: string;
  selectionStart: number;
  selectionEnd: number;
};

export function applyTextEdit(value: string, edit: TextEdit): string {
  return value.slice(0, edit.start) + edit.text + value.slice(edit.end);
}

/** An opening code fence: 3+ backticks or tildes, up to 3 spaces indented. */
const OPENING_FENCE = /^ {0,3}(`{3,}|~{3,})/;

type OpenFence = { char: string; length: number };

function openingFence(line: string): OpenFence | null {
  const match = OPENING_FENCE.exec(line);
  if (!match) return null;
  // A backtick fence's info string cannot contain backticks (CommonMark).
  if (match[1][0] === "`" && line.slice(match[0].length).includes("`")) {
    return null;
  }
  return { char: match[1][0], length: match[1].length };
}

function closesFence(line: string, fence: OpenFence): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
  return Boolean(
    match && match[1][0] === fence.char && match[1].length >= fence.length,
  );
}

/** The fence still open after these lines, or null when all are closed. */
function openFenceAfter(lines: string[]): OpenFence | null {
  let open: OpenFence | null = null;
  for (const line of lines) {
    if (open) {
      if (closesFence(line, open)) open = null;
    } else {
      open = openingFence(line);
    }
  }
  return open;
}

function lineStartOf(value: string, position: number): number {
  return position === 0 ? 0 : value.lastIndexOf("\n", position - 1) + 1;
}

function lineEndOf(value: string, position: number): number {
  const end = value.indexOf("\n", position);
  return end === -1 ? value.length : end;
}

/**
 * Whether the caret sits inside a fenced code block: a fence opened on an
 * earlier line and not closed before the caret's line. The opening and the
 * closing fence lines themselves count as outside.
 */
export function isInsideCodeFence(value: string, position: number): boolean {
  const lineStart = lineStartOf(value, position);
  const before = value.slice(0, Math.max(0, lineStart - 1));
  const open = lineStart === 0 ? null : openFenceAfter(before.split("\n"));
  if (!open) return false;
  const line = value.slice(lineStart, lineEndOf(value, position));
  return !closesFence(line, open);
}

/** Whether the draft has a code fence line (opened or closed). */
export function hasCodeFence(value: string): boolean {
  return value.split("\n").some((line) => openingFence(line) !== null);
}

/**
 * Enter sends only a one-line answer with no code; once the draft spans
 * lines or holds a code block, Enter adds a line and Ctrl/⌘+Enter sends.
 */
export function enterSends(value: string): boolean {
  return !value.includes("\n") && !hasCodeFence(value);
}

/**
 * The message to send for a draft, or "" when there is nothing to send.
 * Prose and code are sent as typed (markdown): only blank space around the
 * whole answer goes, so indentation inside code blocks is kept. A code block
 * left open is closed so the code cannot swallow the rest of the chat.
 */
export function formatAnswer(draft: string): string {
  // The first line is never inside a block, so trimming the whole answer
  // only drops blank space around it, never code indentation.
  const answer = draft.trim();
  const lines = answer.split("\n");
  // Only fences and blank lines: an empty code block is not an answer.
  if (lines.every((line) => !line.trim() || openingFence(line) !== null)) {
    return "";
  }
  const open = openFenceAfter(lines);
  return open ? `${answer}\n${open.char.repeat(open.length)}` : answer;
}

/**
 * The `</>` button: inserts an empty fenced block at the caret, on its own
 * lines, with the caret inside; with a selection, fences the selected text.
 * The fence is longer than any backtick run in the selection, so pasted
 * markdown cannot close it early.
 */
export function insertCodeFence(
  value: string,
  selectionStart: number,
  selectionEnd: number,
): TextEdit {
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);
  const selected = value.slice(selectionStart, selectionEnd).replace(/\n$/, "");

  const longestRun = Math.max(
    0,
    ...(selected.match(/`+/g) ?? []).map((run) => run.length),
  );
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  const prefix = before && !before.endsWith("\n") ? "\n" : "";
  const suffix = after.startsWith("\n") ? "" : "\n";
  const open = `${prefix}${fence}\n`;
  const text = `${open}${selected}\n${fence}${suffix}`;
  const innerStart = selectionStart + open.length;

  return {
    start: selectionStart,
    end: selectionEnd,
    text,
    selectionStart: innerStart,
    selectionEnd: innerStart + selected.length,
  };
}

/** The lines a selection touches, ignoring a final line it only reaches. */
function touchedLines(
  value: string,
  selectionStart: number,
  selectionEnd: number,
) {
  const lastPosition =
    selectionEnd > selectionStart && value[selectionEnd - 1] === "\n"
      ? selectionEnd - 1
      : selectionEnd;
  const start = lineStartOf(value, selectionStart);
  const end = lineEndOf(value, lastPosition);
  return { start, end, lines: value.slice(start, end).split("\n") };
}

/**
 * Tab inside a code block: inserts one indent at the caret (or over a selection
 * inside one line); with a selection across lines, indents every touched,
 * non-empty line.
 */
export function indentSelection(
  value: string,
  selectionStart: number,
  selectionEnd: number,
): TextEdit {
  const selected = value.slice(selectionStart, selectionEnd);
  if (!selected.includes("\n")) {
    const caret = selectionStart + CODE_INDENT.length;
    return {
      start: selectionStart,
      end: selectionEnd,
      text: CODE_INDENT,
      selectionStart: caret,
      selectionEnd: caret,
    };
  }

  const { start, end, lines } = touchedLines(
    value,
    selectionStart,
    selectionEnd,
  );
  const added = lines.map((line) => (line ? CODE_INDENT.length : 0));
  const text = lines
    .map((line, i) => (added[i] ? CODE_INDENT + line : line))
    .join("\n");
  const totalAdded = added.reduce((sum, n) => sum + n, 0);
  const firstLineShift = selectionStart === start ? 0 : added[0];

  return {
    start,
    end,
    text,
    selectionStart: selectionStart + firstLineShift,
    selectionEnd: selectionEnd + totalAdded,
  };
}

function leadingIndentLength(line: string): number {
  if (line.startsWith("\t")) return 1;
  let count = 0;
  while (count < CODE_INDENT.length && line[count] === " ") count += 1;
  return count;
}

/**
 * Shift+Tab inside a code block: removes one indent (a tab or up to two spaces)
 * from every line the selection touches, the caret's line included.
 */
export function outdentSelection(
  value: string,
  selectionStart: number,
  selectionEnd: number,
): TextEdit {
  const { start, end, lines } = touchedLines(
    value,
    selectionStart,
    selectionEnd,
  );
  const removed = lines.map(leadingIndentLength);

  // Maps an offset of the old value to the new one.
  const lineStarts: number[] = [];
  let offset = start;
  for (const line of lines) {
    lineStarts.push(offset);
    offset += line.length + 1;
  }
  const mapPosition = (position: number) => {
    let shift = 0;
    for (let i = 0; i < lines.length; i += 1) {
      if (lineStarts[i] > position) break;
      shift += Math.min(removed[i], position - lineStarts[i]);
    }
    return position - shift;
  };

  return {
    start,
    end,
    text: lines.map((line, i) => line.slice(removed[i])).join("\n"),
    selectionStart: mapPosition(selectionStart),
    selectionEnd: mapPosition(selectionEnd),
  };
}

/** Enter inside a code block: a new line that keeps the current line's indent. */
export function insertNewlineWithIndent(
  value: string,
  selectionStart: number,
  selectionEnd: number,
): TextEdit {
  const lineStart = lineStartOf(value, selectionStart);
  const indent =
    value.slice(lineStart, selectionStart).match(/^[\t ]*/)?.[0] ?? "";
  const text = `\n${indent}`;
  const caret = selectionStart + text.length;
  return {
    start: selectionStart,
    end: selectionEnd,
    text,
    selectionStart: caret,
    selectionEnd: caret,
  };
}

/**
 * A fenced code block of a draft: `start` is where its opening fence line
 * starts, `end` where its closing fence line ends (before its line break), or
 * the end of the draft when the block is left open.
 */
export type CodeBlockRange = {
  start: number;
  end: number;
  /** False while the block is left open. */
  closed: boolean;
  /** A fence that closes the block, e.g. "```". */
  fence: string;
};

/** The fenced code blocks of a draft, in order. */
export function findCodeBlocks(value: string): CodeBlockRange[] {
  const blocks: CodeBlockRange[] = [];
  let open: { fence: OpenFence; start: number } | null = null;
  let offset = 0;
  for (const line of value.split("\n")) {
    const lineEnd = offset + line.length;
    if (open) {
      if (closesFence(line, open.fence)) {
        blocks.push({
          start: open.start,
          end: lineEnd,
          closed: true,
          fence: open.fence.char.repeat(open.fence.length),
        });
        open = null;
      }
    } else {
      const fence = openingFence(line);
      if (fence) open = { fence, start: offset };
    }
    offset = lineEnd + 1;
  }
  if (open) {
    blocks.push({
      start: open.start,
      end: value.length,
      closed: false,
      fence: open.fence.char.repeat(open.fence.length),
    });
  }
  return blocks;
}

/**
 * The fenced block the caret is in, fence lines included (a caret on the
 * opening or closing fence line counts), or null in prose.
 */
export function codeBlockAt(
  value: string,
  position: number,
): CodeBlockRange | null {
  return (
    findCodeBlocks(value).find(
      (block) => position >= block.start && position <= block.end,
    ) ?? null
  );
}

/** Whether the `</>` button acts as "exit code block" at this caret. */
export function isInCodeBlock(value: string, position: number): boolean {
  return codeBlockAt(value, position) !== null;
}

/**
 * The `</>` button as a toggle, so it never nests fences:
 * - in prose, inserts a block ({@link insertCodeFence});
 * - in an empty block (only blank lines between the fences), removes the
 *   block, so an accidental tap is undone by tapping again;
 * - in a block with code, leaves it: the caret moves to a prose line right
 *   after the closing fence (added when the block is still open).
 */
export function toggleCodeFence(
  value: string,
  selectionStart: number,
  selectionEnd: number,
): TextEdit {
  const block = codeBlockAt(value, selectionStart);
  if (!block) return insertCodeFence(value, selectionStart, selectionEnd);

  const lines = value.slice(block.start, block.end).split("\n");
  const body = lines.slice(1, block.closed ? -1 : undefined);
  if (body.every((line) => !line.trim())) {
    // The block and the line break that ends it.
    const end = value[block.end] === "\n" ? block.end + 1 : block.end;
    return {
      start: block.start,
      end,
      text: "",
      selectionStart: block.start,
      selectionEnd: block.start,
    };
  }

  if (!block.closed) {
    const text = `${value.endsWith("\n") ? "" : "\n"}${block.fence}\n`;
    const caret = value.length + text.length;
    return {
      start: value.length,
      end: value.length,
      text,
      selectionStart: caret,
      selectionEnd: caret,
    };
  }

  // A closed block: reuse an empty line right after it, or add one.
  const nextLineStart = block.end + 1;
  const hasEmptyNextLine =
    value[block.end] === "\n" &&
    (nextLineStart === value.length || value[nextLineStart] === "\n");
  if (hasEmptyNextLine) {
    return {
      start: nextLineStart,
      end: nextLineStart,
      text: "",
      selectionStart: nextLineStart,
      selectionEnd: nextLineStart,
    };
  }
  return {
    start: block.end,
    end: block.end,
    text: "\n",
    selectionStart: nextLineStart,
    selectionEnd: nextLineStart,
  };
}
