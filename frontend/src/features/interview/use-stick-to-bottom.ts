"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/** Within this distance of the end, the reader counts as at the bottom. */
export const STICK_TO_BOTTOM_PX = 32;

/** How long after a wheel, touch or key a scroll counts as the reader's. */
const USER_SCROLL_WINDOW_MS = 1000;
const USER_SCROLL_EVENTS = ["wheel", "touchmove"] as const;
const SCROLL_UP_KEYS = new Set(["PageUp", "ArrowUp", "Home"]);

export type ScrollMetrics = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

/**
 * Whether a chat list scrolls its own messages. On phones in a browser tab
 * the list grows with its content instead (`doc-scroll:overflow-visible`)
 * and the document scrolls, so the browser can collapse its toolbars.
 */
export function scrollsItself(overflowY: string): boolean {
  return overflowY === "auto" || overflowY === "scroll";
}

export function distanceFromBottom({
  scrollTop,
  scrollHeight,
  clientHeight,
}: ScrollMetrics): number {
  return scrollHeight - scrollTop - clientHeight;
}

/**
 * Whether the reader is still following the newest message after a scroll.
 * Reaching the end always re-attaches; only the reader scrolling up lets
 * go (a smooth scroll on its way down to a new message passes through "not
 * at bottom", and the page shifting by itself is not the reader).
 */
export function nextAtBottom({
  atBottom,
  distance,
  scrolledUp,
  byReader,
}: {
  atBottom: boolean;
  distance: number;
  scrolledUp: boolean;
  byReader: boolean;
}): boolean {
  if (distance <= STICK_TO_BOTTOM_PX) return true;
  if (scrolledUp && byReader) return false;
  return atBottom;
}

/** The list itself, or the document when the list grows with its content. */
export function scrollTargetOf(container: HTMLElement): HTMLElement | Window {
  return scrollsItself(getComputedStyle(container).overflowY)
    ? container
    : window;
}

function metricsOf(target: HTMLElement | Window): ScrollMetrics {
  if (target instanceof HTMLElement) {
    return {
      scrollTop: target.scrollTop,
      scrollHeight: target.scrollHeight,
      clientHeight: target.clientHeight,
    };
  }
  const root = document.documentElement;
  return {
    scrollTop: window.scrollY,
    scrollHeight: root.scrollHeight,
    clientHeight: root.clientHeight,
  };
}

/**
 * Keeps a chat transcript on its newest message: on open, on each new or
 * streamed message, and while the list or the screen changes size (phone
 * keyboard, growing composer) as long as the reader is at the bottom.
 * Scrolled up, the position stays. Follows the document instead of the list
 * when the list does not scroll itself (see `scrollsItself`); `followPage:
 * false` leaves the document alone (a read-only transcript under a report).
 *
 * Call the returned function right before older messages are prepended, so
 * the reader stays on the message they were reading.
 */
export function useStickToBottom(
  scrollRef: RefObject<HTMLElement | null>,
  bottomRef: RefObject<HTMLElement | null>,
  content: unknown,
  { followPage = true }: { followPage?: boolean } = {},
): () => void {
  const prependingRef = useRef<number | null>(null);
  const hasFollowedPageRef = useRef(false);
  const followPageRef = useRef(followPage);
  const atBottomRef = useRef(true);

  useEffect(() => {
    followPageRef.current = followPage;
  }, [followPage]);

  const beforePrepend = useCallback(() => {
    const container = scrollRef.current;
    if (!container) return;
    prependingRef.current = metricsOf(scrollTargetOf(container)).scrollHeight;
  }, [scrollRef]);

  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const target = scrollTargetOf(container);

    if (prependingRef.current !== null) {
      const added = metricsOf(target).scrollHeight - prependingRef.current;
      prependingRef.current = null;
      target.scrollTo({
        top: metricsOf(target).scrollTop + added,
        behavior: "instant",
      });
      return;
    }

    if (target !== window) {
      // Scroll the list itself: scrollIntoView would also scroll every
      // scrollable ancestor (the shell, the page) and push the pinned
      // question and the setup panel above the screen.
      target.scrollTo({
        top: metricsOf(target).scrollHeight,
        behavior: "smooth",
      });
      return;
    }

    if (!followPageRef.current) return;
    // The page is the reader's too: a new or streamed message only pulls it
    // down from the bottom, never from a message scrolled back to (but
    // opening a chat always lands on its newest message). The page jumps
    // rather than glides (`instant` overrides the root's scroll-smooth): a
    // smooth scroll aims at the page's height when it starts and stops short
    // when the reply or the composer grows on the way.
    if (hasFollowedPageRef.current && !atBottomRef.current) return;
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    });
    hasFollowedPageRef.current = true;
  }, [content, scrollRef, bottomRef]);

  // The list gets shorter when the phone keyboard opens (or the composer
  // grows), or longer as a reply streams in: a reader at the newest message
  // keeps it in view instead of letting it slide under the composer.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    let lastTop: number | null = null;
    // Scrolls up the page makes by itself (a composer shrinking after Send,
    // the tab bar coming back, the browser keeping a field in view) are not
    // the reader leaving the bottom: only ones right after a wheel, a touch
    // or a scrolling key count.
    let userScrollUntil = 0;
    const onInput = () => {
      userScrollUntil = performance.now() + USER_SCROLL_WINDOW_MS;
    };
    // Keys scroll the page only outside text fields (typing there is not).
    const onKey = (event: KeyboardEvent) => {
      const field = (event.target as Element | null)?.closest?.(
        "textarea, input, [contenteditable]",
      );
      if (SCROLL_UP_KEYS.has(event.key) && !field) onInput();
    };
    const onScroll = (event: Event) => {
      const target = scrollTargetOf(container);
      // A scroll of the other surface (the page clamping while the list is
      // the scroller, or the reverse) says nothing about the reader.
      const source = event.currentTarget === window ? window : container;
      if (source !== target) return;
      const metrics = metricsOf(target);
      atBottomRef.current = nextAtBottom({
        atBottom: atBottomRef.current,
        distance: distanceFromBottom(metrics),
        scrolledUp: lastTop !== null && metrics.scrollTop < lastTop,
        byReader: performance.now() < userScrollUntil,
      });
      lastTop = metrics.scrollTop;
    };
    const stick = () => {
      if (!atBottomRef.current) return;
      const target = scrollTargetOf(container);
      if (target === window && !followPageRef.current) return;
      target.scrollTo({
        top: metricsOf(target).scrollHeight,
        behavior: "instant",
      });
    };
    const observer = new ResizeObserver(stick);

    container.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", stick);
    for (const type of USER_SCROLL_EVENTS) {
      window.addEventListener(type, onInput, { passive: true, capture: true });
    }
    window.addEventListener("keydown", onKey, { capture: true });
    observer.observe(container);
    // The page also grows without the list: the composer's toolbar coming
    // back after a reply, the tab bar returning when the field blurs. (The
    // root and body keep the viewport's height; the shell grows.)
    observer.observe(container.closest(".app-shell") ?? document.body);
    return () => {
      container.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", stick);
      for (const type of USER_SCROLL_EVENTS) {
        window.removeEventListener(type, onInput, { capture: true });
      }
      window.removeEventListener("keydown", onKey, { capture: true });
      observer.disconnect();
    };
  }, [scrollRef]);

  return beforePrepend;
}
