/**
 * Module-level store for PWA install state, read through `usePwaInstall`.
 *
 * `beforeinstallprompt` can fire before React hydrates, so the root layout
 * also ships a tiny inline script (`PWA_INSTALL_CAPTURE_SCRIPT`) that stashes
 * the event on `window`; the store adopts it on first load and keeps
 * listening afterwards.
 */

export type PwaPlatform = "ios" | "android" | "desktop" | "other";

export type InstallOutcome = "accepted" | "dismissed" | "unavailable";

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

declare global {
  interface Window {
    __honeInstallPrompt?: BeforeInstallPromptEvent | null;
  }
  interface Navigator {
    /** iOS Safari: true when launched from the home screen. */
    standalone?: boolean;
  }
}

export interface PwaInstallSnapshot {
  /** A deferred `beforeinstallprompt` is available (Chromium on Android/desktop). */
  canPrompt: boolean;
  /** Running as an installed app (display-mode standalone & co, or iOS home screen). */
  isInstalled: boolean;
  platform: PwaPlatform;
  /** iOS Safari, where install is manual: Share → "Add to Home Screen". */
  isIOSSafari: boolean;
  /**
   * Chrome on iOS, which also offers Share → "Add to Home Screen" (iOS 16.4+);
   * its Share button sits in the address bar.
   */
  isIOSChrome: boolean;
  /** An app's built-in web view (Instagram, Facebook, Google app…): no install. */
  isInAppBrowser: boolean;
}

export const PWA_INSTALL_CAPTURE_SCRIPT = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__honeInstallPrompt=e;});`;

const SERVER_SNAPSHOT: PwaInstallSnapshot = {
  canPrompt: false,
  isInstalled: false,
  platform: "other",
  isIOSSafari: false,
  isIOSChrome: false,
  isInAppBrowser: false,
};

const INSTALLED_DISPLAY_MODES = [
  "standalone",
  "fullscreen",
  "minimal-ui",
  "window-controls-overlay",
];

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedViaEvent = false;
let snapshot: PwaInstallSnapshot = SERVER_SNAPSHOT;
type PlatformInfo = Omit<PwaInstallSnapshot, "canPrompt" | "isInstalled">;

let platformInfo: PlatformInfo | null = null;
const listeners = new Set<() => void>();

// Google app, Facebook, Instagram, LINE, and Android WebViews ("; wv)").
const IN_APP_BROWSER = /GSA|FBAN|FBAV|Instagram|Line\/|; wv\)/;

export function detectPlatform(ua: string = navigator.userAgent): PlatformInfo {
  const isInAppBrowser = IN_APP_BROWSER.test(ua);
  // iPadOS 13+ reports itself as "Macintosh"; touch support gives it away.
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (/Macintosh/.test(ua) &&
      typeof navigator !== "undefined" &&
      navigator.maxTouchPoints > 1);
  if (isIOS) {
    const isIOSSafari =
      /Safari/.test(ua) &&
      !isInAppBrowser &&
      !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    const isIOSChrome = /CriOS/.test(ua) && !isInAppBrowser;
    return { platform: "ios", isIOSSafari, isIOSChrome, isInAppBrowser };
  }
  const notIOS = { isIOSSafari: false, isIOSChrome: false, isInAppBrowser };
  if (/Android/i.test(ua)) return { platform: "android", ...notIOS };
  if (/Mobi|Tablet/i.test(ua)) return { platform: "other", ...notIOS };
  return { platform: "desktop", ...notIOS };
}

/**
 * Which install banner fits this browser:
 * - `prompt`: Chromium fired `beforeinstallprompt` (one-tap install).
 * - `ios-safari` / `ios-chrome`: iOS has no install event; Safari and, since
 *   iOS 16.4, Chrome add web apps through Share → "Add to Home Screen".
 * - `android`: Android without the event (another browser, or Chrome holding
 *   it back after its own prompt was dismissed): the browser menu installs.
 * Other iOS browsers, in-app web views and desktops without the event get
 * none (the /download page covers them).
 */
export type InstallBannerVariant =
  | "prompt"
  | "ios-safari"
  | "ios-chrome"
  | "android";

export function getInstallBannerVariant({
  canPrompt,
  isInstalled,
  platform,
  isIOSSafari,
  isIOSChrome,
  isInAppBrowser,
}: PwaInstallSnapshot): InstallBannerVariant | null {
  if (isInstalled) return null;
  if (canPrompt) return "prompt";
  if (isIOSSafari) return "ios-safari";
  if (isIOSChrome) return "ios-chrome";
  if (platform === "android" && !isInAppBrowser) return "android";
  return null;
}

function detectInstalled(): boolean {
  if (installedViaEvent || navigator.standalone === true) return true;
  return INSTALLED_DISPLAY_MODES.some(
    (mode) => window.matchMedia(`(display-mode: ${mode})`).matches,
  );
}

function computeSnapshot(): PwaInstallSnapshot {
  platformInfo ??= detectPlatform();
  const isInstalled = detectInstalled();
  return {
    canPrompt: deferredPrompt !== null && !isInstalled,
    isInstalled,
    ...platformInfo,
  };
}

function emit() {
  snapshot = computeSnapshot();
  listeners.forEach((listener) => listener());
}

let initialized = false;

function init() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  if (window.__honeInstallPrompt) {
    deferredPrompt = window.__honeInstallPrompt;
    window.__honeInstallPrompt = null;
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    window.__honeInstallPrompt = null;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installedViaEvent = true;
    emit();
  });
  for (const mode of INSTALLED_DISPLAY_MODES) {
    window
      .matchMedia(`(display-mode: ${mode})`)
      .addEventListener("change", emit);
  }

  snapshot = computeSnapshot();
}

init();

export function subscribe(listener: () => void) {
  init();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): PwaInstallSnapshot {
  return snapshot;
}

export function getServerSnapshot(): PwaInstallSnapshot {
  return SERVER_SNAPSHOT;
}

/**
 * Opens the native install dialog. A deferred prompt can be used only once,
 * so it is dropped afterwards whatever the outcome.
 */
export async function promptInstall(): Promise<InstallOutcome> {
  const event = deferredPrompt;
  if (!event) return "unavailable";
  deferredPrompt = null;
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    return outcome;
  } catch {
    return "unavailable";
  } finally {
    emit();
  }
}
