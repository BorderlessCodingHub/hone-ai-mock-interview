import { describe, expect, it } from "vitest";

import {
  formatTopicAngleLabel,
  getTopicCardLabels,
  getTopicLoopLabels,
  getVisibleThemeLabel,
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

describe("getVisibleThemeLabel", () => {
  it("keeps a theme that differs from the title", () => {
    expect(getVisibleThemeLabel("Design de APIs", "Idempotency keys")).toBe(
      "Design de APIs",
    );
    expect(getVisibleThemeLabel("API design", "Idempotency keys")).toBe(
      "API design",
    );
  });

  it("hides a theme that repeats the title, ignoring case and accents", () => {
    expect(
      getVisibleThemeLabel("Modelagem de domínio", "Modelagem de domínio"),
    ).toBeUndefined();
    expect(
      getVisibleThemeLabel("Modelagem de domínio", "modelagem de dominio"),
    ).toBeUndefined();
    expect(
      getVisibleThemeLabel("Domain modeling", "  DOMAIN   modeling "),
    ).toBeUndefined();
    expect(getVisibleThemeLabel("Cache", "Caché")).toBeUndefined();
  });

  it("returns undefined without a theme", () => {
    expect(getVisibleThemeLabel(undefined, "Caching")).toBeUndefined();
    expect(getVisibleThemeLabel("  ", "Caching")).toBeUndefined();
  });
});

describe("getTopicLoopLabels", () => {
  it("uses the topic as the title and the angle as what to reinforce", () => {
    expect(
      getTopicLoopLabels("idempotency keys", "detecting a repeated payment"),
    ).toEqual({
      title: "Idempotency keys",
      reinforce: "Detecting a repeated payment",
    });
  });

  it("drops the reinforce line when the angle is empty", () => {
    expect(getTopicLoopLabels("Caching", "  ")).toEqual({
      title: "Caching",
      reinforce: null,
    });
    expect(getTopicLoopLabels("Caching", null)).toEqual({
      title: "Caching",
      reinforce: null,
    });
  });

  it("drops the reinforce line when the angle repeats the topic", () => {
    expect(getTopicLoopLabels("Caching", "  caching ")).toEqual({
      title: "Caching",
      reinforce: null,
    });
  });

  it("falls back to the angle when the topic is empty", () => {
    expect(getTopicLoopLabels("", "write-path invalidation")).toEqual({
      title: "Write-path invalidation",
      reinforce: null,
    });
  });
});
