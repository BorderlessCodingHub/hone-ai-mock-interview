import { describe, expect, it } from "vitest";

import {
  CONTENT_LOCALE_HEADER,
  getContentLocale,
  parseContentLocale,
} from "./content-locale";

describe("parseContentLocale", () => {
  it.each(["en", "pt"] as const)("accepts %s", (locale) => {
    expect(parseContentLocale(locale)).toBe(locale);
  });

  it("tolerates case and surrounding whitespace", () => {
    expect(parseContentLocale(" PT ")).toBe("pt");
  });

  it.each(["fr", "pt-BR", "english", "", "en,pt"])(
    "returns null for invalid value %s",
    (value) => {
      expect(parseContentLocale(value)).toBeNull();
    },
  );

  it.each([undefined, null, 1])("returns null for non-string %s", (value) => {
    expect(parseContentLocale(value)).toBeNull();
  });

  it("uses the first value of a repeated header", () => {
    expect(parseContentLocale(["pt", "en"])).toBe("pt");
  });
});

describe("getContentLocale", () => {
  it("reads the X-Hone-Locale header (node lowercases header names)", () => {
    expect(
      getContentLocale({
        headers: { [CONTENT_LOCALE_HEADER.toLowerCase()]: "pt" },
      }),
    ).toBe("pt");
  });

  it("returns null when the header is absent", () => {
    expect(getContentLocale({ headers: {} })).toBeNull();
  });

  it("returns null when the header is invalid", () => {
    expect(getContentLocale({ headers: { "x-hone-locale": "de" } })).toBeNull();
  });
});
