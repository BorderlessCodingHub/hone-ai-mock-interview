"use client";

import { useEffect, type RefObject } from "react";

/** Gap kept between the block and the visible edges, in px. */
const MARGIN = 12;

/**
 * While a field inside `ref` has focus, keeps the whole block (the fields and
 * the submit button) inside the visual viewport, i.e. above the on-screen
 * keyboard. When the block is taller than the visible area, the focused field
 * wins: the block's top stays in view instead of its bottom.
 *
 * Works from the visual viewport, so it covers iOS (the keyboard overlays the
 * layout viewport) and Android with `interactive-widget=resizes-content`.
 */
export function useKeepInView(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const block = ref.current;
    const viewport = window.visualViewport;
    if (!block || !viewport) return;

    let frame = 0;

    const align = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const focused = document.activeElement;
        if (!(focused instanceof HTMLInputElement) || !block.contains(focused))
          return;
        const rect = block.getBoundingClientRect();
        const visibleTop = viewport.offsetTop + MARGIN;
        const visibleBottom = viewport.offsetTop + viewport.height - MARGIN;
        if (rect.top >= visibleTop && rect.bottom <= visibleBottom) return;
        // Above the visible area: bring the top back down. Below it: scroll
        // until the bottom fits, but never past the top.
        const delta =
          rect.top < visibleTop
            ? rect.top - visibleTop
            : Math.min(rect.bottom - visibleBottom, rect.top - visibleTop);
        window.scrollBy({ top: delta });
      });
    };

    block.addEventListener("focusin", align);
    viewport.addEventListener("resize", align);
    return () => {
      cancelAnimationFrame(frame);
      block.removeEventListener("focusin", align);
      viewport.removeEventListener("resize", align);
    };
  }, [ref]);
}
