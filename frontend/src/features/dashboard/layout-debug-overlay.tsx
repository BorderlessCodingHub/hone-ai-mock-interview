"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

export const LAYOUT_DEBUG_STORAGE_KEY = "hone:debug:layout";

/**
 * Whether the on-device layout readout is on. `?debug=layout` turns it on
 * and remembers it (in-app navigation drops the query); `?debug=off` turns
 * it off again; otherwise localStorage `hone:debug:layout` = "1" decides.
 */
export function readLayoutDebugFlag(
  search: string,
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null,
): boolean {
  const param = new URLSearchParams(search).get("debug");
  try {
    if (param === "layout") {
      storage?.setItem(LAYOUT_DEBUG_STORAGE_KEY, "1");
      return true;
    }
    if (param === "off") {
      storage?.removeItem(LAYOUT_DEBUG_STORAGE_KEY);
      return false;
    }
    return storage?.getItem(LAYOUT_DEBUG_STORAGE_KEY) === "1";
  } catch {
    // Storage blocked (private mode): the query alone still works.
    return param === "layout";
  }
}

const px = (value: number) => `${Math.round(value)}`;

function readLayout(): { text: string; top: number } {
  const root = document.documentElement;
  const rootStyle = getComputedStyle(root);
  const viewport = window.visualViewport;
  const composer = document.querySelector<HTMLElement>("[data-chat-composer]");
  const textarea = composer?.querySelector("textarea");
  const card = composer?.querySelector<HTMLElement>("[data-composer-card]");
  const shell = document.querySelector<HTMLElement>(".app-shell");
  const lines = [
    `inner ${px(window.innerHeight)}  client ${px(root.clientHeight)}  scrollY ${px(window.scrollY)}`,
    viewport
      ? `vv h ${px(viewport.height)}  top ${px(viewport.offsetTop)}  pageTop ${px(viewport.pageTop)}  scale ${viewport.scale.toFixed(2)}`
      : "vv —",
    `--app-height ${rootStyle.getPropertyValue("--app-height").trim() || "—"}  --app-offset-top ${rootStyle.getPropertyValue("--app-offset-top").trim() || "—"}`,
    `kbd-open ${root.hasAttribute("data-keyboard-open") ? "yes" : "no"}  expanded ${composer?.hasAttribute("data-expanded") ? "yes" : "no"}  safe-bottom ${shell ? getComputedStyle(shell).getPropertyValue("--app-safe-bottom").trim() || "—" : "—"}`,
    shell
      ? `shell top ${px(shell.getBoundingClientRect().top)} h ${px(shell.offsetHeight)}`
      : "shell —",
    textarea
      ? `field client ${px(textarea.clientHeight)} scroll ${px(textarea.scrollHeight)} max ${getComputedStyle(textarea).maxHeight} inline ${textarea.style.height || "—"}`
      : "field —",
    card
      ? `card h ${px(card.offsetHeight)} bottom ${px(card.getBoundingClientRect().bottom)}`
      : "card —",
  ];
  return { text: lines.join("\n"), top: viewport?.offsetTop ?? 0 };
}

function LayoutDebugPanel() {
  const [layout, setLayout] = useState(readLayout);

  useEffect(() => {
    const refresh = () => setLayout(readLayout());
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", refresh);
    viewport?.addEventListener("scroll", refresh);
    window.addEventListener("resize", refresh);
    window.addEventListener("scroll", refresh, { passive: true });
    // Catches layout changes without a viewport event (expand, typing).
    const timer = window.setInterval(refresh, 400);
    return () => {
      viewport?.removeEventListener("resize", refresh);
      viewport?.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", refresh);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <pre
      aria-hidden
      data-testid="layout-debug"
      // Fixed elements follow the layout viewport: offset by the visual
      // viewport so it stays on screen while iOS pans for the keyboard.
      style={{ top: layout.top }}
      className="pointer-events-none fixed left-0 z-[2147483647] m-0 max-w-[100vw] bg-black/60 px-1 py-0.5 font-mono text-[10px] leading-tight whitespace-pre-wrap text-white"
    >
      {layout.text}
    </pre>
  );
}

/**
 * On-device layout readout for debugging the phone keyboard layout (see
 * `readLayoutDebugFlag`). Off by default: then it renders nothing and
 * listens to nothing.
 */
export function LayoutDebugOverlay() {
  // The server render (and hydration) never shows it.
  const enabled = useSyncExternalStore(
    subscribeToNothing,
    getLayoutDebugFlag,
    () => false,
  );
  return enabled ? <LayoutDebugPanel /> : null;
}

// Read once per page load: the flag only changes with a new URL.
let layoutDebugFlag: boolean | undefined;

function getLayoutDebugFlag(): boolean {
  if (layoutDebugFlag === undefined) {
    let storage: Storage | null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    layoutDebugFlag = readLayoutDebugFlag(window.location.search, storage);
  }
  return layoutDebugFlag;
}

function subscribeToNothing() {
  return () => {};
}
