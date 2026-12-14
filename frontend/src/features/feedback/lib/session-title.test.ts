import { describe, expect, it } from "vitest";

import { APP_MESSAGES } from "../../app-locale/messages";

import { buildSessionTitle } from "./session-title";

const NOW = new Date(2026, 11, 14);
const session = {
  level: "mid" as const,
  createdAt: new Date(2026, 11, 9, 14, 32).toISOString(),
  turnCount: 6,
  resumeName: "maya-okafor-cv.pdf",
};

describe("buildSessionTitle", () => {
  it("builds the Portuguese title, subtitle and resume line", () => {
    const result = buildSessionTitle(
      session,
      APP_MESSAGES.pt.feedback,
      "pt",
      NOW,
    );
    expect(result.title).toBe("Entrevista simulada · Pleno");
    expect(result.date).toBe("9 de dez.");
    expect(result.subtitle).toBe("9 de dez. · 14:32 · 6 perguntas");
    expect(result.fullDate).toBe("9 de dez. de 2026, 14:32");
    expect(result.resumeLine).toBe("Currículo: maya-okafor-cv.pdf");
  });

  it("builds the English title and subtitle", () => {
    const result = buildSessionTitle(
      session,
      APP_MESSAGES.en.feedback,
      "en",
      NOW,
    );
    expect(result.title).toBe("Mock interview · Mid");
    expect(result.subtitle).toBe("Dec 9 · 2:32 PM · 6 questions");
    expect(result.resumeLine).toBe("Resume: maya-okafor-cv.pdf");
  });

  it("keeps the year for a session from another year", () => {
    const result = buildSessionTitle(
      { ...session, createdAt: new Date(2025, 10, 20, 9, 5).toISOString() },
      APP_MESSAGES.pt.feedback,
      "pt",
      NOW,
    );
    expect(result.subtitle).toBe("20 de nov. de 2025 · 9:05 · 6 perguntas");
  });

  it("uses the singular and drops the question count when there is none", () => {
    expect(
      buildSessionTitle(
        { ...session, turnCount: 1 },
        APP_MESSAGES.en.feedback,
        "en",
        NOW,
      ).questions,
    ).toBe("1 question");
    expect(
      buildSessionTitle(
        { ...session, turnCount: 0 },
        APP_MESSAGES.en.feedback,
        "en",
        NOW,
      ).subtitle,
    ).toBe("Dec 9 · 2:32 PM");
  });

  it("returns no resume line without a name", () => {
    const result = buildSessionTitle(
      { ...session, resumeName: "" },
      APP_MESSAGES.en.feedback,
      "en",
      NOW,
    );
    expect(result.resumeLine).toBe("");
  });
});
