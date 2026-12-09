import { describe, expect, it } from "vitest";

import {
  applyTextEdit,
  enterSends,
  findCodeBlocks,
  formatAnswer,
  hasCodeFence,
  indentSelection,
  insertCodeFence,
  insertNewlineWithIndent,
  isInCodeBlock,
  isInsideCodeFence,
  outdentSelection,
  toggleCodeFence,
  type TextEdit,
} from "./code-answer";

/** Applies an edit and renders the new selection as [ and ] markers. */
function render(value: string, edit: TextEdit): string {
  const next = applyTextEdit(value, edit);
  return (
    next.slice(0, edit.selectionStart) +
    "[" +
    next.slice(edit.selectionStart, edit.selectionEnd) +
    "]" +
    next.slice(edit.selectionEnd)
  );
}

/** Splits a value marked with "|" into the text and the caret offset. */
function caret(marked: string): [string, number] {
  const position = marked.indexOf("|");
  return [marked.replace("|", ""), position];
}

describe("insertCodeFence", () => {
  it("inserts an empty block with the caret inside in an empty draft", () => {
    expect(render("", insertCodeFence("", 0, 0))).toBe("```\n[]\n```\n");
  });

  it("puts the block on its own lines after prose", () => {
    const value = "My approach:";

    expect(render(value, insertCodeFence(value, 12, 12))).toBe(
      "My approach:\n```\n[]\n```\n",
    );
  });

  it("splits a line when inserted mid-line and keeps the rest after", () => {
    const value = "before after";

    expect(render(value, insertCodeFence(value, 7, 7))).toBe(
      "before \n```\n[]\n```\nafter",
    );
  });

  it("uses an empty line without adding new ones", () => {
    const value = "a\n\nb";

    expect(render(value, insertCodeFence(value, 2, 2))).toBe(
      "a\n```\n[]\n```\nb",
    );
  });

  it("wraps a selection and selects the code", () => {
    const value = "Look:\nconst a = 1;\nconst b = 2;\nDone.";

    expect(render(value, insertCodeFence(value, 6, 31))).toBe(
      "Look:\n```\n[const a = 1;\nconst b = 2;]\n```\nDone.",
    );
  });

  it("does not leave an empty line when the selection ends with one", () => {
    const value = "x = 1\n";

    expect(render(value, insertCodeFence(value, 0, 6))).toBe(
      "```\n[x = 1]\n```\n",
    );
  });

  it("uses a longer fence when the selection contains backticks", () => {
    const value = "const md = `\n```js\nx\n```\n`;";
    const edit = insertCodeFence(value, 0, value.length);

    expect(applyTextEdit(value, edit)).toBe("````\n" + value + "\n````\n");
  });
});

describe("isInsideCodeFence", () => {
  it("is false for prose", () => {
    expect(isInsideCodeFence(...caret("just | text\nmore"))).toBe(false);
  });

  it("is true between the fences", () => {
    expect(isInsideCodeFence(...caret("intro\n```ts\n  co|de\n```\nend"))).toBe(
      true,
    );
  });

  it("is true on an empty line of a block", () => {
    expect(isInsideCodeFence(...caret("```\n|\n```"))).toBe(true);
  });

  it("treats the fence lines themselves as outside", () => {
    expect(isInsideCodeFence(...caret("```ts|\ncode\n```"))).toBe(false);
    expect(isInsideCodeFence(...caret("```\ncode\n```|"))).toBe(false);
  });

  it("is false after a closed block", () => {
    expect(isInsideCodeFence(...caret("```\ncode\n```\nprose |here"))).toBe(
      false,
    );
  });

  it("is true in a block that is not closed yet", () => {
    expect(isInsideCodeFence(...caret("text\n```\nline\n  |"))).toBe(true);
  });

  it("needs the same fence to close a block", () => {
    expect(isInsideCodeFence(...caret("````\n```\n|\n````"))).toBe(true);
    expect(isInsideCodeFence(...caret("~~~\n```\n|"))).toBe(true);
  });

  it("counts several blocks", () => {
    const value = "```\na\n```\ntext\n```\nb|\n```";

    expect(isInsideCodeFence(...caret(value))).toBe(true);
    expect(isInsideCodeFence(...caret("```\na\n```\nte|xt\n```\nb\n```"))).toBe(
      false,
    );
  });

  it("ignores inline code that is not a fence", () => {
    expect(isInsideCodeFence(...caret("use ```x``` here\n|"))).toBe(false);
  });
});

describe("enterSends", () => {
  it("sends a one-line answer", () => {
    expect(enterSends("A short answer.")).toBe(true);
    expect(enterSends("")).toBe(true);
  });

  it("adds a line once the answer spans lines", () => {
    expect(enterSends("first\nsecond")).toBe(false);
  });

  it("adds a line once the answer holds a code fence", () => {
    expect(enterSends("```ts")).toBe(false);
    expect(hasCodeFence("text\n~~~\ncode")).toBe(true);
  });
});

describe("Tab, Shift+Tab and Enter inside a fence", () => {
  const value = "Here:\n```\nif (x) {\n  y();\n}\n```";

  it("indents at the caret and over selected lines inside the block", () => {
    const start = value.indexOf("y();");

    expect(render(value, indentSelection(value, start, start))).toBe(
      "Here:\n```\nif (x) {\n    []y();\n}\n```",
    );
    expect(
      render(
        value,
        indentSelection(value, value.indexOf("if"), value.indexOf("}")),
      ),
    ).toBe("Here:\n```\n[  if (x) {\n    y();\n]}\n```");
  });

  it("outdents inside the block", () => {
    const start = value.indexOf("y();");

    expect(render(value, outdentSelection(value, start, start))).toBe(
      "Here:\n```\nif (x) {\n[]y();\n}\n```",
    );
  });

  it("keeps indentation on Enter inside the block", () => {
    const end = value.indexOf("y();") + 4;

    expect(render(value, insertNewlineWithIndent(value, end, end))).toBe(
      "Here:\n```\nif (x) {\n  y();\n  []\n}\n```",
    );
  });
});

describe("formatAnswer", () => {
  it("trims prose answers", () => {
    expect(formatAnswer("  hello \n")).toBe("hello");
  });

  it("returns an empty string for blank drafts and empty code blocks", () => {
    expect(formatAnswer("  \n\t\n")).toBe("");
    expect(formatAnswer("```\n\n```\n")).toBe("");
    expect(formatAnswer("```ts\n  \n```")).toBe("");
  });

  it("closes a code block left open", () => {
    expect(formatAnswer("See:\n```\n  x = 1\n")).toBe("See:\n```\n  x = 1\n```");
    expect(formatAnswer("````\na\n```\n")).toBe("````\na\n```\n````");
  });

  it("keeps a 300-word answer with a code snippet as typed", () => {
    const word = "lorem";
    const paragraph = (n: number) => Array(n).fill(word).join(" ");
    const code = [
      "```ts",
      "function debounce<T extends unknown[]>(fn: (...args: T) => void, ms: number) {",
      "  let timer: ReturnType<typeof setTimeout> | undefined;",
      "  return (...args: T) => {",
      "    clearTimeout(timer);",
      "    timer = setTimeout(() => fn(...args), ms);",
      "  };",
      "}",
      "```",
    ].join("\n");
    const answer = [paragraph(150), "", code, "", paragraph(150)].join("\n");
    const formatted = formatAnswer(`\n\n${answer}\n  \n`);

    expect(formatted).toBe(answer);
    expect(formatted.split(/\s+/).filter((w) => w === word)).toHaveLength(300);
    expect(formatted).toContain("\n    clearTimeout(timer);\n");
  });
});

describe("indentSelection", () => {
  it("inserts an indent at the caret", () => {
    expect(render("ab", indentSelection("ab", 1, 1))).toBe("a  []b");
  });

  it("replaces a selection inside one line with an indent", () => {
    expect(render("abc", indentSelection("abc", 1, 2))).toBe("a  []c");
  });

  it("indents every touched non-empty line of a multi-line selection", () => {
    const value = "a\n\nb\nc";

    expect(render(value, indentSelection(value, 0, 4))).toBe("[  a\n\n  b]\nc");
  });

  it("ignores the last line when the selection ends at its start", () => {
    const value = "a\nb\nc";

    expect(render(value, indentSelection(value, 0, 4))).toBe("[  a\n  b\n]c");
  });

  it("keeps the selection start after the indent mid-line", () => {
    const value = "ab\ncd";

    expect(render(value, indentSelection(value, 1, 4))).toBe("  a[b\n  c]d");
  });
});

describe("outdentSelection", () => {
  it("removes up to one indent from the caret's line", () => {
    const value = "x\n    y";

    expect(render(value, outdentSelection(value, 7, 7))).toBe("x\n  y[]");
  });

  it("removes a single leading space or tab", () => {
    expect(render(" a", outdentSelection(" a", 2, 2))).toBe("a[]");
    expect(render("\t\ta", outdentSelection("\t\ta", 3, 3))).toBe("\ta[]");
  });

  it("outdents every touched line of a selection", () => {
    const value = "  a\n    b\nc";

    expect(render(value, outdentSelection(value, 0, 9))).toBe("[a\n  b]\nc");
  });

  it("does not move the caret before the line start", () => {
    const value = "    a";

    expect(render(value, outdentSelection(value, 1, 1))).toBe("[]  a");
  });

  it("leaves unindented lines alone", () => {
    expect(render("a", outdentSelection("a", 1, 1))).toBe("a[]");
  });
});

describe("insertNewlineWithIndent", () => {
  it("keeps the current line's indentation", () => {
    const value = "  if (x) {";

    expect(render(value, insertNewlineWithIndent(value, 10, 10))).toBe(
      "  if (x) {\n  []",
    );
  });

  it("inserts a plain newline on an unindented line", () => {
    expect(render("ab", insertNewlineWithIndent("ab", 1, 1))).toBe("a\n[]b");
  });

  it("only copies indentation before the caret", () => {
    const value = "    x";

    expect(render(value, insertNewlineWithIndent(value, 2, 2))).toBe(
      "  \n  []  x",
    );
  });
});

describe("findCodeBlocks", () => {
  it("finds closed and open blocks with their ranges", () => {
    const draft = "a\n```js\nx\n```\nb\n~~~~\ny";
    expect(findCodeBlocks(draft)).toEqual([
      { start: 2, end: 13, closed: true, fence: "```" },
      { start: 16, end: draft.length, closed: false, fence: "~~~~" },
    ]);
  });

  it("returns nothing for prose", () => {
    expect(findCodeBlocks("just `inline` code")).toEqual([]);
  });
});

describe("isInCodeBlock", () => {
  it("counts the fence lines and the lines between them", () => {
    expect(isInCodeBlock(...caret("```|\ncode\n```"))).toBe(true);
    expect(isInCodeBlock(...caret("```\nco|de\n```"))).toBe(true);
    expect(isInCodeBlock(...caret("```\ncode\n```|"))).toBe(true);
    expect(isInCodeBlock(...caret("```\ncode\n```\n|"))).toBe(false);
    expect(isInCodeBlock(...caret("pro|se"))).toBe(false);
  });

  it("is true anywhere after an unclosed fence", () => {
    expect(isInCodeBlock(...caret("a\n```\nx\n\n|"))).toBe(true);
  });
});

describe("toggleCodeFence", () => {
  const toggle = (marked: string) => {
    const [value, position] = caret(marked);
    return render(value, toggleCodeFence(value, position, position));
  };

  it("inserts a block in prose, like insertCodeFence", () => {
    expect(toggle("My approach:|")).toBe("My approach:\n```\n[]\n```\n");
  });

  it("leaves a closed block onto a new prose line after the closing fence", () => {
    expect(toggle("Intro:\n```\nconst a = 1;|\n```")).toBe(
      "Intro:\n```\nconst a = 1;\n```\n[]",
    );
  });

  it("reuses an empty line right after the block", () => {
    expect(toggle("```\nco|de\n```\n")).toBe("```\ncode\n```\n[]");
    expect(toggle("```\nco|de\n```\n\nmore")).toBe("```\ncode\n```\n[]\nmore");
  });

  it("adds a line when prose follows the block directly", () => {
    expect(toggle("```\nco|de\n```\nafter")).toBe("```\ncode\n```\n[]\nafter");
  });

  it("leaves from the fence lines too", () => {
    expect(toggle("```ts|\ncode\n```\n")).toBe("```ts\ncode\n```\n[]");
    expect(toggle("```\ncode\n```|")).toBe("```\ncode\n```\n[]");
  });

  it("closes an unclosed block and puts the caret after it", () => {
    expect(toggle("Look:\n```\nx = 1|")).toBe("Look:\n```\nx = 1\n```\n[]");
    expect(toggle("```\nx = 1\n|")).toBe("```\nx = 1\n```\n[]");
    expect(toggle("````\na\n```\n|")).toBe("````\na\n```\n````\n[]");
  });

  it("removes an empty block (an accidental tap)", () => {
    expect(toggle("```\n|\n```\n")).toBe("[]");
    expect(toggle("My approach:\n```\n  |\n```\nafter")).toBe(
      "My approach:\n[]after",
    );
    expect(toggle("```|")).toBe("[]");
  });

  it("never nests fences, however often it is tapped", () => {
    let value = "";
    let position = 0;
    for (let tap = 0; tap < 7; tap += 1) {
      const edit = toggleCodeFence(value, position, position);
      value = applyTextEdit(value, edit);
      position = edit.selectionStart;
      const fences = value.split("\n").filter((line) => line.startsWith("```"));
      expect(fences.length).toBeLessThanOrEqual(2);
    }
    expect(value).toBe("```\n\n```\n");
  });

  it("enters, types, leaves and keeps typing prose", () => {
    let value = "Answer: ";
    let edit = toggleCodeFence(value, value.length, value.length);
    value = applyTextEdit(value, edit);
    const code = "return 1;";
    value =
      value.slice(0, edit.selectionStart) + code + value.slice(edit.selectionStart);
    const inside = edit.selectionStart + code.length;
    expect(isInsideCodeFence(value, inside)).toBe(true);

    edit = toggleCodeFence(value, inside, inside);
    value = applyTextEdit(value, edit);
    expect(isInsideCodeFence(value, edit.selectionStart)).toBe(false);
    expect(isInCodeBlock(value, edit.selectionStart)).toBe(false);
    value = value.slice(0, edit.selectionStart) + "Done.";
    expect(value).toBe("Answer: \n```\nreturn 1;\n```\nDone.");
  });
});
