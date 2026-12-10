import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCALE_HEADER, isHoneApiUrl, localeHeaderFor } from "./locale-header";

const API = "https://api.hone.test";

function stubCookie(cookie: string) {
  vi.stubGlobal("document", { cookie });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("localeHeaderFor", () => {
  it("sends the given locale to the Hone API", () => {
    expect(localeHeaderFor(`${API}/api/review-items`, API, "en")).toEqual({
      [LOCALE_HEADER]: "en",
    });
    expect(localeHeaderFor(`${API}/api/review-items`, API, "pt")).toEqual({
      [LOCALE_HEADER]: "pt",
    });
  });

  it("uses the header name the API expects", () => {
    expect(LOCALE_HEADER).toBe("X-Hone-Locale");
  });

  it("reads the locale from the shared cookie at call time", () => {
    stubCookie("other=1; hone-site-locale=pt");
    expect(localeHeaderFor(`${API}/api/weak-answers`, API)).toEqual({
      [LOCALE_HEADER]: "pt",
    });

    stubCookie("hone-site-locale=en");
    expect(localeHeaderFor(`${API}/api/weak-answers`, API)).toEqual({
      [LOCALE_HEADER]: "en",
    });
  });

  it("defaults to English when the cookie is missing or invalid", () => {
    stubCookie("other=1");
    expect(localeHeaderFor(`${API}/api/x`, API)).toEqual({
      [LOCALE_HEADER]: "en",
    });

    stubCookie("hone-site-locale=fr");
    expect(localeHeaderFor(`${API}/api/x`, API)).toEqual({
      [LOCALE_HEADER]: "en",
    });
  });

  it("defaults to English outside the browser", () => {
    expect(typeof document).toBe("undefined");
    expect(localeHeaderFor(`${API}/api/x`, API)).toEqual({
      [LOCALE_HEADER]: "en",
    });
  });

  it("sends nothing to other hosts", () => {
    expect(localeHeaderFor("https://cdn.example.com/x", API, "pt")).toEqual({});
    expect(
      localeHeaderFor("https://api.hone.test.evil.com/api", API, "pt"),
    ).toEqual({});
  });
});

describe("isHoneApiUrl", () => {
  it("matches the base URL and paths under it", () => {
    expect(isHoneApiUrl(API, API)).toBe(true);
    expect(isHoneApiUrl(`${API}/api/resumes/`, API)).toBe(true);
    expect(isHoneApiUrl(`${API}?a=1`, API)).toBe(true);
    expect(isHoneApiUrl(`${API}/api`, `${API}/`)).toBe(true);
  });

  it("respects a path prefix in the base URL", () => {
    const base = "https://labs.test/hone-api";
    expect(isHoneApiUrl(`${base}/api/x`, base)).toBe(true);
    expect(isHoneApiUrl("https://labs.test/other/api/x", base)).toBe(false);
    expect(isHoneApiUrl("https://labs.test/hone-api-other/x", base)).toBe(
      false,
    );
  });

  it("rejects other hosts, ports and an empty base", () => {
    expect(isHoneApiUrl("https://api.hone.test:8443/api", API)).toBe(false);
    expect(
      isHoneApiUrl("https://evil.test/?u=https://api.hone.test", API),
    ).toBe(false);
    expect(isHoneApiUrl("/api/x", "")).toBe(false);
  });
});
