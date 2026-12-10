import { describe, expect, it } from "vitest";

import {
  formatTopicAngleLabel,
  getTopicCardLabels,
  toSentenceCase,
} from "./format-topic-angle";

describe("formatTopicAngleLabel", () => {
  it("joins topic and angle with an em dash", () => {
    expect(formatTopicAngleLabel("caching", "write-path invalidation")).toBe(
      "caching — write-path invalidation",
    );
  });

  it("returns topic only when angle is missing or blank", () => {
    expect(formatTopicAngleLabel("caching")).toBe("caching");
    expect(formatTopicAngleLabel("caching", null)).toBe("caching");
    expect(formatTopicAngleLabel("caching", undefined)).toBe("caching");
    expect(formatTopicAngleLabel("caching", "   ")).toBe("caching");
  });
});

describe("toSentenceCase", () => {
  it("capitalizes only the first letter", () => {
    expect(toSentenceCase("estratégia de testes")).toBe("Estratégia de testes");
    expect(toSentenceCase("escolha de protocolo (sse vs WebSocket)")).toBe(
      "Escolha de protocolo (sse vs WebSocket)",
    );
  });

  it("handles accented first letters", () => {
    expect(toSentenceCase("éticas de IA")).toBe("Éticas de IA");
  });

  it("keeps text that already starts uppercase or with a non-letter", () => {
    expect(toSentenceCase("API design")).toBe("API design");
    expect(toSentenceCase("(sse) streaming")).toBe("(sse) streaming");
  });

  it("trims and collapses whitespace", () => {
    expect(toSentenceCase("  feedback   de IA \n")).toBe("Feedback de IA");
  });

  it("returns an empty string for missing or blank input", () => {
    expect(toSentenceCase("")).toBe("");
    expect(toSentenceCase("   ")).toBe("");
    expect(toSentenceCase(null)).toBe("");
    expect(toSentenceCase(undefined)).toBe("");
  });
});

describe("getTopicCardLabels", () => {
  it("uses the angle as title and the topic as eyebrow, both sentence case", () => {
    expect(
      getTopicCardLabels("streaming", "escolha de protocolo (sse vs websocket)"),
    ).toEqual({
      eyebrow: "Streaming",
      title: "Escolha de protocolo (sse vs websocket)",
    });
  });

  it("falls back to the topic as title when the angle is blank", () => {
    expect(getTopicCardLabels("caching", "  ")).toEqual({
      eyebrow: null,
      title: "Caching",
    });
    expect(getTopicCardLabels("caching", null)).toEqual({
      eyebrow: null,
      title: "Caching",
    });
  });

  it("drops a blank topic eyebrow", () => {
    expect(getTopicCardLabels(" ", "write-path invalidation")).toEqual({
      eyebrow: null,
      title: "Write-path invalidation",
    });
  });
});
