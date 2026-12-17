"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { cn } from "@/lib/utils";

import { canvasPixelRatio } from "./canvas-size";
import type { PdfDocument } from "./load-pdfjs";
import type { PdfPageSize } from "./use-pdf-document";

type RenderTask = { promise: Promise<void>; cancel: () => void };

/**
 * One PDF page drawn to a canvas at `width` CSS pixels (its height follows
 * the page's aspect ratio), crisp on dense screens. With `scrollRoot` it
 * only renders once the page nears the visible area. A re-render (new
 * width) draws into a fresh canvas and swaps it in when done, so zooming
 * never flashes a blank page.
 */
export function PdfPageCanvas({
  doc,
  pageNumber,
  size,
  width,
  scrollRoot,
  label,
  className,
}: {
  doc: PdfDocument;
  pageNumber: number;
  size: PdfPageSize;
  width: number;
  scrollRoot?: RefObject<HTMLElement | null>;
  /** Read to screen readers; omit for a decorative thumbnail. */
  label?: string;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [nearView, setNearView] = useState(!scrollRoot);
  const [rendered, setRendered] = useState(false);
  const height = Math.round((size.height / size.width) * width);

  useEffect(() => {
    if (!scrollRoot) return;
    const host = hostRef.current;
    if (!host) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setNearView(true);
      },
      // Start drawing a screen ahead of the scroll.
      { root: scrollRoot.current, rootMargin: "100% 0px" },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [scrollRoot]);

  useEffect(() => {
    const host = hostRef.current;
    if (!nearView || !host || width <= 0) return;
    let task: RenderTask | null = null;
    let cancelled = false;

    void (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;
        const cssHeight = (size.height / size.width) * width;
        const ratio = canvasPixelRatio(
          width,
          cssHeight,
          window.devicePixelRatio,
        );
        const viewport = page.getViewport({
          scale: (width / size.width) * ratio,
        });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.className = "block h-full w-full";
        canvas.setAttribute("aria-hidden", "true");
        task = page.render({ canvas, viewport }) as RenderTask;
        await task.promise;
        if (cancelled) return;
        // Free the previous canvas' memory right away (iOS caps it).
        for (const old of host.querySelectorAll("canvas")) {
          old.width = 0;
          old.height = 0;
        }
        host.replaceChildren(canvas);
        setRendered(true);
      } catch {
        // A cancelled render rejects; a broken page keeps its blank sheet.
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, size, width, nearView]);

  useEffect(() => {
    const host = hostRef.current;
    return () => {
      for (const canvas of host?.querySelectorAll("canvas") ?? []) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  return (
    <div
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-pdf-page={pageNumber}
      data-rendered={rendered ? "" : undefined}
      style={{ width, height }}
      className={cn(
        "relative shrink-0 overflow-hidden bg-paper-white",
        className,
      )}
    >
      {/* A soft shimmer on the blank sheet until the canvas covers it. */}
      {!rendered && (
        <div className="absolute inset-0 animate-pulse bg-mist-gray" />
      )}
      <div ref={hostRef} className="absolute inset-0" />
    </div>
  );
}
