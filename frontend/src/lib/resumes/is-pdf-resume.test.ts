import { describe, expect, it } from "vitest";

import { isPdfResumeName } from "./is-pdf-resume";

describe("isPdfResumeName", () => {
  it.each([
    ["maya-okafor.pdf", true],
    ["Maya Okafor CV.PDF", true],
    ["resume.pdf ", true],
    ["resume.tex", false],
    ["resume.pdf.tex", false],
    ["pdf", false],
  ])("%s -> %s", (name, expected) => {
    expect(isPdfResumeName(name)).toBe(expected);
  });
});
