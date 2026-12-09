"use client";

import { useEffect } from "react";

// Smaller differences are browser toolbars collapsing, not a keyboard.
const KEYBOARD_MIN_HEIGHT_PX = 120;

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
      delete root.dataset.keyboardOpen;
    };

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const keyboardOpen =
          window.innerHeight - viewport.height > KEYBOARD_MIN_HEIGHT_PX;

        // Pinch-zoom also shrinks the visual viewport; leave that alone.
        if (!keyboardOpen || viewport.scale > 1.01) {
          reset();
          return;
        }

        root.style.setProperty("--app-height", `${viewport.height}px`);
        root.style.setProperty("--app-offset-top", `${viewport.offsetTop}px`);
        // Lets CSS tighten the chat while the keyboard is up (index.css).
        root.dataset.keyboardOpen = "";
      });
    };

    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    update();

    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      reset();
    };
  }, []);
}
