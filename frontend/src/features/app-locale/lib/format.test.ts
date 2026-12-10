import { describe, expect, it } from "vitest";

import { formatDate, formatNumber, formatRelativeTime } from "./format";

const DATE = new Date(Date.UTC(2026, 11, 9, 12));

describe("formatDate", () => {
  it("formats in English and Brazilian Portuguese", () => {
    const options: Intl.DateTimeFormatOptions = {
      dateStyle: "long",
      timeZone: "UTC",
    };
    expect(formatDate("en", DATE, options)).toBe("December 9, 2026");
    expect(formatDate("pt", DATE, options)).toBe("9 de dezembro de 2026");
  });

  it("accepts ISO strings and returns '' for invalid input", () => {
    expect(
      formatDate("pt", "2026-12-09T12:00:00Z", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "UTC",
      }),
    ).toBe("09/12/2026");
    expect(formatDate("en", "not a date")).toBe("");
  });
});

describe("formatNumber", () => {
  it("uses the locale's separators", () => {
    expect(formatNumber("en", 1234.5)).toBe("1,234.5");
    expect(formatNumber("pt", 1234.5)).toBe("1.234,5");
  });
});

describe("formatRelativeTime", () => {
  it("picks the largest whole unit", () => {
    const threeDaysAgo = DATE.getTime() - 3 * 24 * 60 * 60 * 1000;
    expect(formatRelativeTime("en", threeDaysAgo, DATE)).toBe("3 days ago");
    expect(formatRelativeTime("pt", threeDaysAgo, DATE)).toBe("há 3 dias");
  });

  it("uses words for yesterday", () => {
    const yesterday = DATE.getTime() - 24 * 60 * 60 * 1000;
    expect(formatRelativeTime("en", yesterday, DATE)).toBe("yesterday");
    expect(formatRelativeTime("pt", yesterday, DATE)).toBe("ontem");
  });
});
