import { describe, expect, it } from "vitest";

import {
  detectPlatform,
  getInstallBannerVariant,
  type PwaInstallSnapshot,
} from "./pwa-install-store";

const UA = {
  iosSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iosChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  iosInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101",
  iosFirefox:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36",
  desktopChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const snapshot = (ua: string, extra: Partial<PwaInstallSnapshot> = {}) => ({
  canPrompt: false,
  isInstalled: false,
  ...detectPlatform(ua),
  ...extra,
});

describe("detectPlatform", () => {
  it("tells iOS Safari from Chrome on iOS", () => {
    expect(detectPlatform(UA.iosSafari)).toMatchObject({
      platform: "ios",
      isIOSSafari: true,
      isIOSChrome: false,
    });
    expect(detectPlatform(UA.iosChrome)).toMatchObject({
      platform: "ios",
      isIOSSafari: false,
      isIOSChrome: true,
    });
  });

  it("flags in-app browsers", () => {
    expect(detectPlatform(UA.iosInstagram).isInAppBrowser).toBe(true);
    expect(detectPlatform(UA.androidWebView).isInAppBrowser).toBe(true);
    expect(detectPlatform(UA.androidChrome).isInAppBrowser).toBe(false);
  });
});

describe("getInstallBannerVariant", () => {
  it("offers the one-tap install whenever the browser allows it", () => {
    expect(
      getInstallBannerVariant(snapshot(UA.desktopChrome, { canPrompt: true })),
    ).toBe("prompt");
    expect(
      getInstallBannerVariant(snapshot(UA.androidChrome, { canPrompt: true })),
    ).toBe("prompt");
  });

  it("shows Add to Home Screen steps on iOS Safari and Chrome", () => {
    expect(getInstallBannerVariant(snapshot(UA.iosSafari))).toBe("ios-safari");
    expect(getInstallBannerVariant(snapshot(UA.iosChrome))).toBe("ios-chrome");
  });

  it("shows the browser-menu steps on Android without the install event", () => {
    expect(getInstallBannerVariant(snapshot(UA.androidChrome))).toBe("android");
  });

  it("stays hidden where installing is not possible or already done", () => {
    expect(getInstallBannerVariant(snapshot(UA.iosInstagram))).toBeNull();
    expect(getInstallBannerVariant(snapshot(UA.iosFirefox))).toBeNull();
    expect(getInstallBannerVariant(snapshot(UA.androidWebView))).toBeNull();
    expect(getInstallBannerVariant(snapshot(UA.desktopChrome))).toBeNull();
    expect(
      getInstallBannerVariant(snapshot(UA.iosSafari, { isInstalled: true })),
    ).toBeNull();
  });
});
