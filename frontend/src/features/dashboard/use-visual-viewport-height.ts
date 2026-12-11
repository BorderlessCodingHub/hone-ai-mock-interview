"use client";

import { useEffect } from "react";

// Smaller differences are browser toolbars collapsing, not a keyboard.
const KEYBOARD_MIN_HEIGHT_PX = 120;

/**
 * Whether an on-screen keyboard covers part of the page: the visual viewport
 * is much shorter than the layout viewport. The layout height is the larger
 * of innerHeight and the root's clientHeight, so a browser whose innerHeight
 * follows the keyboard (as some iOS WebViews may) is still detected. Android
 * resizes both with the keyboard, so it reads as closed there, as intended.
 * Pinch-zoom also shrinks the visual viewport; that is not a keyboard.
 */
export function isKeyboardOpen({
  innerHeight,
  clientHeight,
  viewportHeight,
  scale,
}: {
  innerHeight: number;
  clientHeight: number;
  viewportHeight: number;
  scale: number;
}): boolean {
  if (scale > 1.01) return false;
  const layoutHeight = Math.max(innerHeight, clientHeight);
  return layoutHeight - viewportHeight > KEYBOARD_MIN_HEIGHT_PX;
}

/**
 * Where the visible area starts in the document: the layout viewport's
 * scroll plus the visual viewport's offset inside it (`pageTop`).
 */
export function visibleAreaTop(
  viewport: Pick<VisualViewport, "offsetTop"> & { pageTop?: number },
  scrollY: number = window.scrollY,
): number {
  return Math.max(0, viewport.pageTop ?? viewport.offsetTop + scrollY);
}

/**
 * How much of the layout viewport's bottom the keyboard covers: the gap
 * between the visual viewport's bottom edge and the layout viewport's.
 * Sticky and fixed elements are placed against the layout viewport, so a
 * bottom offset of this much lifts them onto the keyboard (iOS overlays the
 * keyboard; Android resizes the layout viewport, leaving no gap).
 */
export function keyboardInset({
  innerHeight,
  viewportHeight,
  offsetTop,
}: {
  innerHeight: number;
  viewportHeight: number;
  offsetTop: number;
}): number {
  return Math.max(0, Math.round(innerHeight - offsetTop - viewportHeight));
}

/**
 * iOS Safari ignores `interactive-widget=resizes-content`: the on-screen
 * keyboard only shrinks the *visual* viewport and Safari then pans the page
 * to reveal the focused field, pushing a `100dvh` shell's header off screen.
 * While a keyboard is open this pins the shell to the visible area through
 * `--app-height` / `--app-offset-top` (read by AppShell), so the composer
 * sits right above the keyboard and the header stays put. Android already
 * resizes the layout viewport, so the variables stay unset there.
 */
export function useVisualViewportHeight() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) {
      return;
    }

    const root = document.documentElement;
    let frame = 0;

    const reset = () => {
      root.style.removeProperty("--app-height");
      root.style.removeProperty("--app-offset-top");
      root.style.removeProperty("--app-keyboard-inset");
      delete root.dataset.keyboardOpen;
    };

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const keyboardOpen = isKeyboardOpen({
          innerHeight: window.innerHeight,
          clientHeight: root.clientHeight,
          viewportHeight: viewport.height,
          scale: viewport.scale,
        });

        if (!keyboardOpen) {
          reset();
          // The screen the page has to fill. On a phone in a browser tab
          // the shell's floor is 100svh (toolbars shown), but iOS can
          // collapse the toolbars (it does when the keyboard opens) and a
          // page that short cannot scroll to bring them back: the document
          // then ended above the screen's bottom and WebKit placed the
          // fixed tab bar at its end, over a blank strip (index.css).
          // Kept while a keyboard is open: the page must not shrink then.
          if (viewport.scale <= 1.01) {
            root.style.setProperty(
              "--app-visible-height",
              `${Math.round(viewport.height)}px`,
            );
          }
          return;
        }

        root.style.setProperty("--app-height", `${viewport.height}px`);
        // pageTop, not offsetTop: the shell is placed in the document, and
        // iOS may scroll the layout viewport itself to reveal the caret
        // (scrollY > 0). With offsetTop the shell then sat that much above
        // the visible area, leaving a blank strip over the keyboard.
        root.style.setProperty(
          "--app-offset-top",
          `${visibleAreaTop(viewport)}px`,
        );
        // When the document scrolls (phone browser tab), the shell is not
        // pinned: sticky composers lift by this much instead (index.css).
        root.style.setProperty(
          "--app-keyboard-inset",
          `${keyboardInset({
            innerHeight: window.innerHeight,
            viewportHeight: viewport.height,
            offsetTop: viewport.offsetTop,
          })}px`,
        );
        // Lets CSS tighten the chat while the keyboard is up (index.css).
        root.dataset.keyboardOpen = "";
      });
    };

    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    window.addEventListener("scroll", update, { passive: true });
    update();

    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      reset();
      root.style.removeProperty("--app-visible-height");
    };
  }, []);
}
