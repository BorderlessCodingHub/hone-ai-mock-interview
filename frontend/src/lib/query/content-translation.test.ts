import { describe, expect, it } from "vitest";

import {
  getContentTranslationStatus,
  type ContentTranslationInput,
} from "./content-translation";

const base: ContentTranslationInput = {
  hasData: true,
  isFetching: false,
  isError: false,
  dataLocale: "en",
  locale: "en",
};

describe("getContentTranslationStatus", () => {
  it("is translating while data from the previous language is refetched", () => {
    expect(
      getContentTranslationStatus({ ...base, locale: "pt", isFetching: true }),
    ).toBe("translating");
  });

  it("stays translating while a failed attempt is retried", () => {
    expect(
      getContentTranslationStatus({
        ...base,
        locale: "pt",
        isFetching: true,
        isError: true,
      }),
    ).toBe("translating");
  });

  it("ignores background refetches of data already in the current language", () => {
    expect(getContentTranslationStatus({ ...base, isFetching: true })).toBe(
      "idle",
    );
  });

  it("is idle once the translated data is on screen", () => {
    expect(
      getContentTranslationStatus({ ...base, dataLocale: "pt", locale: "pt" }),
    ).toBe("idle");
  });

  it("is idle with nothing on screen (first load shows its own loader)", () => {
    expect(
      getContentTranslationStatus({
        ...base,
        hasData: false,
        dataLocale: null,
        locale: "pt",
        isFetching: true,
      }),
    ).toBe("idle");
  });

  it("is idle when switching back before the translation lands", () => {
    expect(
      getContentTranslationStatus({
        ...base,
        dataLocale: "en",
        locale: "en",
        isFetching: true,
      }),
    ).toBe("idle");
  });

  it("fails when the refetch errors and the old text is still shown", () => {
    expect(
      getContentTranslationStatus({ ...base, locale: "pt", isError: true }),
    ).toBe("failed");
  });

  it("is idle when nothing refetches the old-language data", () => {
    expect(getContentTranslationStatus({ ...base, locale: "pt" })).toBe("idle");
  });
});
