"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from "motion/react";
import { Download, Loader2, X, ZoomIn, ZoomOut } from "lucide-react";

import { AppErrorState } from "@/components/app/app-error-state";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { HoneLoader } from "@/features/onboarding/hone-loader";

import { MIN_ZOOM, clampZoom } from "./canvas-size";
import { PdfPageCanvas } from "./pdf-page-canvas";
import { usePdfDocument } from "./use-pdf-document";

/** What the viewer shows: keep the object in state so `load` is stable. */
export type PdfPreviewSource = {
  name: string;
  load: () => Promise<Blob>;
};

/** Fit-to-width never draws pages wider than a printed sheet reads. */
const MAX_FIT_WIDTH = 860;
/** Zoom the toggle switches to from fit-to-width. */
const TOGGLE_ZOOM = 2;
/** A pull on the top bar past this (px) or this fast (px/s) closes. */
const CLOSE_OFFSET = 110;
const CLOSE_VELOCITY = 500;

const PHONE_QUERY = "(max-width: 767px)";

type ZoomAnchor = { x: number; y: number; from: number; to: number };
type Pinch = { distance: number; x: number; y: number; ratio: number };

function touchDistance(touches: ReactTouchEvent["touches"]): number {
  const [a, b] = [touches[0], touches[1]];
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

/**
 * Full-screen sheet on phones (slides up, pull the top bar down to close)
 * and a large centred dialog on wider screens, rendering every page of a
 * PDF with pdf.js: iOS Safari only shows the first page of a PDF in an
 * iframe. It covers the app shell and its tab bar, respects the notch and
 * the home indicator, and the browser / Android back button closes it.
 */
export function ResumePdfViewer({
  source,
  onClose,
  onDownload,
  downloading = false,
}: {
  source: PdfPreviewSource;
  onClose: () => void;
  /** Omitted for a local file that is not uploaded yet. */
  onDownload?: () => void;
  downloading?: boolean;
}) {
  const { t } = useAppLocale();
  const copy = t.resumes.preview;
  const reducedMotion = useReducedMotion() ?? false;
  const [isPhone] = useState(
    () =>
      typeof window !== "undefined" && window.matchMedia(PHONE_QUERY).matches,
  );
  const [attempt, setAttempt] = useState(0);
  const pdf = usePdfDocument(source.load, attempt);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [currentPage, setCurrentPage] = useState(1);
  const [fitWidth, setFitWidth] = useState(0);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const zoomAnchorRef = useRef<ZoomAnchor | null>(null);
  const pinchRef = useRef<Pinch | null>(null);
  const onCloseRef = useRef(onClose);
  const historyRef = useRef<{ marker: string; pushed: boolean } | null>(null);
  const dragControls = useDragControls();

  /**
   * Every close (button, Escape, backdrop, pull down) goes back through the
   * viewer's history entry, so it never lingers as a stale "forward" step;
   * the popstate listener then closes.
   */
  const requestCloseRef = useRef(() => {
    const entry = historyRef.current;
    const state = window.history.state as { honePdfPreview?: string } | null;
    if (entry?.pushed && state?.honePdfPreview === entry.marker) {
      window.history.back();
      return;
    }
    onCloseRef.current();
  });
  const requestClose = () => requestCloseRef.current();

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Modal: the shell (and its tab bar) is inert and does not scroll behind;
  // focus moves in and returns to the trigger; Escape closes.
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    shell?.setAttribute("inert", "");
    shell?.setAttribute("aria-hidden", "true");
    root.style.overflow = "hidden";
    closeButtonRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      requestCloseRef.current();
    };
    // iOS Safari still pinch-zooms the whole screen on gesture events.
    const onGesture = (event: Event) => event.preventDefault();
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("gesturestart", onGesture, { passive: false });
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("gesturestart", onGesture);
      shell?.removeAttribute("inert");
      shell?.removeAttribute("aria-hidden");
      root.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  // A history entry of its own: the back button / gesture closes the viewer
  // instead of leaving the page. Pushed a tick later so a StrictMode
  // remount does not stack two entries.
  useEffect(() => {
    const entry = { marker: `pdf-preview-${Date.now()}`, pushed: false };
    historyRef.current = entry;
    const timer = window.setTimeout(() => {
      // Next.js copies its own router state into the entry (same URL).
      window.history.pushState({ honePdfPreview: entry.marker }, "");
      entry.pushed = true;
    }, 0);
    const onPopState = () => {
      const state = window.history.state as { honePdfPreview?: string } | null;
      if (!entry.pushed || state?.honePdfPreview === entry.marker) return;
      entry.pushed = false;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPopState);
      historyRef.current = null;
      const state = window.history.state as { honePdfPreview?: string } | null;
      // Unmounted another way (sign-out, navigation): drop the entry.
      if (entry.pushed && state?.honePdfPreview === entry.marker) {
        window.history.back();
      }
    };
  }, []);

  // Fit-to-width follows the scroller's width (rotation, desktop resize).
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const measure = () => {
      const style = getComputedStyle(scroller);
      const gutter = window.matchMedia("(min-width: 640px)").matches ? 48 : 24;
      const width =
        scroller.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        gutter;
      setFitWidth(Math.max(0, Math.floor(Math.min(width, MAX_FIT_WIDTH))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  // Keep the point under the fingers (or the centre) in place on zoom.
  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    const scroller = scrollerRef.current;
    if (!anchor || !scroller) return;
    zoomAnchorRef.current = null;
    const factor = anchor.to / anchor.from;
    scroller.scrollLeft = (scroller.scrollLeft + anchor.x) * factor - anchor.x;
    scroller.scrollTop = (scroller.scrollTop + anchor.y) * factor - anchor.y;
  }, [zoom]);

  const ready = pdf.status === "ready";
  const pageCount = ready ? pdf.pages.length : 0;
  const pageWidth = Math.floor(fitWidth * zoom);

  function changeZoom(next: number, x: number, y: number) {
    const to = clampZoom(next);
    if (to === zoom) return;
    zoomAnchorRef.current = { x, y, from: zoom, to };
    setZoom(to);
  }

  function toggleZoom() {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    changeZoom(
      zoom === MIN_ZOOM ? TOGGLE_ZOOM : MIN_ZOOM,
      scroller.clientWidth / 2,
      scroller.clientHeight / 2,
    );
  }

  function updateCurrentPage() {
    const scroller = scrollerRef.current;
    if (!scroller || !pageCount) return;
    const pages = scroller.querySelectorAll<HTMLElement>("[data-pdf-page]");
    const line =
      scroller.getBoundingClientRect().top + scroller.clientHeight * 0.4;
    let current = 1;
    pages.forEach((page, index) => {
      if (page.getBoundingClientRect().top <= line) current = index + 1;
    });
    const atEnd =
      scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
    if (atEnd && scroller.scrollTop > 0) current = pages.length;
    setCurrentPage(current);
  }

  // Pinch inside the pages: a live preview by CSS scale, committed to a
  // re-render at the new zoom when the fingers lift. The browser's own
  // pinch is off here (touch-action), so the top bar never zooms away.
  function onTouchStart(event: ReactTouchEvent<HTMLDivElement>) {
    if (event.touches.length !== 2 || !ready) return;
    const scroller = event.currentTarget;
    const rect = scroller.getBoundingClientRect();
    const midX =
      (event.touches[0].clientX + event.touches[1].clientX) / 2 - rect.left;
    const midY =
      (event.touches[0].clientY + event.touches[1].clientY) / 2 - rect.top;
    pinchRef.current = {
      distance: touchDistance(event.touches),
      x: midX,
      y: midY,
      ratio: 1,
    };
    const pages = pagesRef.current;
    if (pages) {
      pages.style.transformOrigin = `${scroller.scrollLeft + midX}px ${scroller.scrollTop + midY}px`;
    }
  }

  function onTouchMove(event: ReactTouchEvent<HTMLDivElement>) {
    const pinch = pinchRef.current;
    if (!pinch || event.touches.length !== 2) return;
    pinch.ratio = touchDistance(event.touches) / pinch.distance;
    const pages = pagesRef.current;
    if (pages) pages.style.transform = `scale(${pinch.ratio})`;
  }

  function onTouchEnd(event: ReactTouchEvent<HTMLDivElement>) {
    const pinch = pinchRef.current;
    if (!pinch || event.touches.length >= 2) return;
    pinchRef.current = null;
    const pages = pagesRef.current;
    if (pages) pages.style.transform = "";
    changeZoom(zoom * pinch.ratio, pinch.x, pinch.y);
  }

  function startDrag(event: ReactPointerEvent<HTMLElement>) {
    if (!isPhone) return;
    dragControls.start(event);
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.y > CLOSE_OFFSET || info.velocity.y > CLOSE_VELOCITY) {
      requestClose();
    }
  }

  const sheetMotion = isPhone
    ? {
        initial: {
          y: reducedMotion ? 0 : "100%",
          opacity: reducedMotion ? 0 : 1,
        },
        animate: { y: 0, opacity: 1 },
        exit: { y: reducedMotion ? 0 : "100%", opacity: reducedMotion ? 0 : 1 },
      }
    : {
        initial: {
          opacity: 0,
          scale: reducedMotion ? 1 : 0.97,
          y: reducedMotion ? 0 : 8,
        },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: {
          opacity: 0,
          scale: reducedMotion ? 1 : 0.97,
          y: reducedMotion ? 0 : 8,
        },
      };
  const transition = reducedMotion
    ? { duration: 0.12 }
    : isPhone
      ? { type: "spring" as const, damping: 36, stiffness: 420, mass: 0.9 }
      : { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };

  return createPortal(
    <div className="manrope fixed inset-x-0 top-[var(--app-offset-top,0px)] z-[70] flex h-[var(--app-height,100dvh)] items-stretch justify-center md:items-center md:p-8">
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-ink-black/55 max-md:hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={requestClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={copy.dialogLabel(source.name)}
        data-pdf-viewer
        {...sheetMotion}
        transition={transition}
        drag={isPhone ? "y" : false}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={onDragEnd}
        className="relative flex h-full w-full flex-col overflow-hidden bg-[#2b2d31] text-ink-black shadow-2xl md:h-[min(100%,64rem)] md:max-w-4xl md:rounded-3xl md:ring-1 md:ring-black/10"
      >
        <header
          onPointerDown={startDrag}
          className="relative z-10 shrink-0 touch-none border-b border-border-hairline bg-paper-white pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] select-none md:touch-auto md:pt-0"
        >
          <div
            aria-hidden
            className="mx-auto mt-1.5 h-1 w-9 rounded-full bg-smoke-gray/50 md:hidden"
          />
          <div className="flex h-14 items-center gap-1.5 px-1.5 sm:gap-2 sm:px-3 md:h-16">
            <button
              ref={closeButtonRef}
              type="button"
              onClick={requestClose}
              aria-label={copy.close}
              title={copy.close}
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-black transition-colors hover:bg-mist-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold text-ink-black sm:text-[15px]">
                {source.name}
              </h2>
              <p className="truncate text-xs text-text-base">
                {ready ? `PDF · ${copy.pageCount(pageCount)}` : copy.loading}
              </p>
            </div>
            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                disabled={downloading}
                aria-label={copy.download}
                title={copy.download}
                className="flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold text-jade-deep transition-colors hover:bg-jade-pale disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade sm:border sm:border-border-hairline sm:px-4"
              >
                {downloading ? (
                  <Loader2
                    className="h-5 w-5 animate-spin sm:h-4 sm:w-4"
                    aria-hidden
                  />
                ) : (
                  <Download className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden />
                )}
                <span className="max-sm:sr-only">{copy.download}</span>
              </button>
            )}
          </div>
        </header>

        <div
          ref={scrollerRef}
          onScroll={updateCurrentPage}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
          className="relative min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto overscroll-contain pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
        >
          {pdf.status === "loading" && (
            <div className="flex h-full flex-col items-center justify-center gap-5 px-6 pb-[env(safe-area-inset-bottom)]">
              <HoneLoader />
              <p className="text-sm font-medium text-white/80" role="status">
                {copy.loading}
              </p>
            </div>
          )}

          {pdf.status === "error" && (
            <div className="flex min-h-full items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <AppErrorState
                className="w-full max-w-md rounded-3xl"
                headingLevel={3}
                title={copy.errorTitle}
                error={pdf.error}
                fallbackMessage={copy.errorFallback}
                onRetry={() => setAttempt((value) => value + 1)}
              />
            </div>
          )}

          {ready && (
            <div
              ref={pagesRef}
              className="mx-auto flex w-max min-w-full flex-col items-center gap-3 px-3 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:gap-4 sm:px-6 sm:pt-6"
            >
              {fitWidth > 0 &&
                pdf.pages.map((size, index) => (
                  <PdfPageCanvas
                    key={index}
                    doc={pdf.doc}
                    pageNumber={index + 1}
                    size={size}
                    width={pageWidth}
                    scrollRoot={scrollerRef}
                    label={copy.pageLabel(index + 1)}
                    className="rounded-[3px] shadow-[0_1px_2px_rgba(0,0,0,0.3),0_8px_24px_rgba(0,0,0,0.25)]"
                  />
                ))}
            </div>
          )}
        </div>

        {ready && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-center px-4 md:bottom-5">
            <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-ink-black/80 py-1 pr-1 pl-4 text-white shadow-[0_8px_24px_rgba(0,0,0,0.3)] ring-1 ring-white/10 backdrop-blur-md">
              <p
                className="min-w-12 text-center text-sm font-semibold tabular-nums"
                data-page-indicator
              >
                <span className="sr-only">
                  {copy.pageIndicator(currentPage, pageCount)}
                </span>
                <span aria-hidden>
                  {currentPage} / {pageCount}
                </span>
              </p>
              <span aria-hidden className="mx-1 h-5 w-px bg-white/20" />
              <button
                type="button"
                onClick={toggleZoom}
                aria-label={zoom === MIN_ZOOM ? copy.zoomIn : copy.zoomFit}
                title={zoom === MIN_ZOOM ? copy.zoomIn : copy.zoomFit}
                className="flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade-light"
              >
                {zoom === MIN_ZOOM ? (
                  <ZoomIn className="h-[18px] w-[18px]" aria-hidden />
                ) : (
                  <ZoomOut className="h-[18px] w-[18px]" aria-hidden />
                )}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}
