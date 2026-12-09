import { describe, expect, it } from "vitest";

import { applyTextEdit } from "./code-answer";
import { insertTranscript, type DraftSelection } from "./insert-transcript";

function use(
  draft: string,
  transcript: string,
  selection: DraftSelection | null = null,
) {
  const edit = insertTranscript(draft, transcript, selection);
  const value = applyTextEdit(draft, edit);
  return { value, caret: edit.selectionStart, edit };
}

/** The offset of the `|` marker, and the draft without it. */
function caretAt(marked: string): [string, DraftSelection] {
  const position = marked.indexOf("|");
  return [
    marked.slice(0, position) + marked.slice(position + 1),
    { start: position, end: position },
  ];
}

describe("insertTranscript", () => {
  it("fills an empty draft with the trimmed transcript", () => {
    const { value, caret } = use("", "  hello world ");
    expect(value).toBe("hello world");
    expect(caret).toBe(11);
  });

  it("appends at the end with a space when there is no caret", () => {
    expect(use("I would", "use a queue").value).toBe("I would use a queue");
  });

  it("does not double the space when the draft already ends with one", () => {
    expect(use("I would ", "use a queue").value).toBe("I would use a queue");
    expect(use("First point.\n", "Second").value).toBe(
      "First point.\nSecond",
    );
  });

  it("inserts at the caret with spaces on both sides", () => {
    const [draft, selection] = caretAt("I would|queue jobs");
    const { value, caret } = use(draft, "use a", selection);
    expect(value).toBe("I would use a queue jobs");
    expect(caret).toBe("I would use a".length);
  });

  it("keeps existing spacing around the caret", () => {
    const [draft, selection] = caretAt("I would | jobs");
    expect(use(draft, "queue", selection).value).toBe("I would queue jobs");
  });

  it("inserts at the start of the draft", () => {
    const [draft, selection] = caretAt("|then retry");
    expect(use(draft, "First log", selection).value).toBe(
      "First log then retry",
    );
  });

  it("replaces a selection", () => {
    const draft = "Use a stack here";
    const { value } = use(draft, "queue", { start: 6, end: 11 });
    expect(value).toBe("Use a queue here");
  });

  it("clamps a stale selection to the draft", () => {
    expect(use("Hi", "there", { start: 10, end: 20 }).value).toBe("Hi there");
  });

  it("inserts after a code block when the caret is inside it", () => {
    const [draft, selection] = caretAt(
      "Here:\n```js\nconst a = 1;|\n```\nDone.",
    );
    const { value, caret } = use(draft, "It is constant.", selection);
    expect(value).toBe(
      "Here:\n```js\nconst a = 1;\n```\nIt is constant.\nDone.",
    );
    expect(value.slice(0, caret).endsWith("It is constant.")).toBe(true);
  });

  it("treats the fence lines as part of the block", () => {
    const [onOpening, openingSelection] = caretAt("```j|s\ncode\n```");
    expect(use(onOpening, "note", openingSelection).value).toBe(
      "```js\ncode\n```\nnote",
    );
    const [onClosing, closingSelection] = caretAt("```\ncode\n``|`");
    expect(use(onClosing, "note", closingSelection).value).toBe(
      "```\ncode\n```\nnote",
    );
  });

  it("puts the transcript on a line after a block ending the draft", () => {
    expect(use("```\ncode\n```", "Explained").value).toBe(
      "```\ncode\n```\nExplained",
    );
  });

  it("closes a block left open before adding the transcript after it", () => {
    expect(use("Answer:\n````py\nprint(1)", "That prints one.").value).toBe(
      "Answer:\n````py\nprint(1)\n````\nThat prints one.",
    );
    const [draft, selection] = caretAt("~~~\nfoo|\nbar");
    expect(use(draft, "note", selection).value).toBe(
      "~~~\nfoo\nbar\n~~~\nnote",
    );
  });

  it("goes before a block when the caret is at the start of its fence", () => {
    const [draft, selection] = caretAt("Intro\n|```\ncode\n```");
    expect(use(draft, "Look:", selection).value).toBe(
      "Intro\nLook:\n```\ncode\n```",
    );
  });

  it("never replaces a selection that touches a code block", () => {
    const draft = "Text\n```\ncode\n```\nMore";
    const start = draft.indexOf("xt");
    const end = draft.indexOf("ode") + 3;
    const { value } = use(draft, "note", { start, end });
    expect(value).toBe("Text\n```\ncode\n```\nnote\nMore");
  });

  it("leaves code blocks fenced the same way", () => {
    const draft = "a\n```\nx\n```\nb\n```\ny\n```";
    const [marked, selection] = caretAt("a\n```\nx\n```\nb\n```\ny|\n```");
    expect(marked).toBe(draft);
    expect(use(draft, "c", selection).value).toBe(`${draft}\nc`);
  });

  it("inserts in prose between blocks as plain text", () => {
    const [draft, selection] = caretAt("```\nx\n```\nb|\n```\ny\n```");
    expect(use(draft, "c", selection).value).toBe(
      "```\nx\n```\nb c\n```\ny\n```",
    );
  });
});
