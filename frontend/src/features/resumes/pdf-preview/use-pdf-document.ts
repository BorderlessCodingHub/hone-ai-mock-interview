"use client";

import { useEffect, useState } from "react";

import { loadPdfJs, type PdfDocument } from "./load-pdfjs";

export type PdfPageSize = { width: number; height: number };

export type PdfDocumentState =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "ready"; doc: PdfDocument; pages: PdfPageSize[] };

/**
 * Opens the PDF that `load` resolves to with pdf.js. The document is
 * destroyed (worker-side memory freed) when `load` or `attempt` changes and
 * on unmount. `load` must keep its identity between renders (keep it in
 * state); bump `attempt` to retry.
 */
export function usePdfDocument(
  load: () => Promise<Blob>,
  attempt = 0,
): PdfDocumentState {
  const [state, setState] = useState<{
    key: unknown;
    attempt: number;
    value: PdfDocumentState;
  }>({ key: load, attempt, value: { status: "loading" } });

  useEffect(() => {
    let cancelled = false;
    let destroy: (() => Promise<void>) | null = null;

    void (async () => {
      try {
        const [pdfjs, blob] = await Promise.all([loadPdfJs(), load()]);
        if (cancelled) return;
        const data = new Uint8Array(await blob.arrayBuffer());
        if (cancelled) return;
        const task = pdfjs.getDocument({ data });
        destroy = () => task.destroy();
        const doc = await task.promise;
        const pages: PdfPageSize[] = [];
        for (let number = 1; number <= doc.numPages; number++) {
          const page = await doc.getPage(number);
          const viewport = page.getViewport({ scale: 1 });
          pages.push({ width: viewport.width, height: viewport.height });
        }
        if (cancelled) return;
        setState({
          key: load,
          attempt,
          value: { status: "ready", doc, pages },
        });
      } catch (error) {
        if (cancelled) return;
        setState({ key: load, attempt, value: { status: "error", error } });
      }
    })();

    return () => {
      cancelled = true;
      void destroy?.();
    };
  }, [load, attempt]);

  // A new source or retry shows the loading state until it settles.
  if (state.key !== load || state.attempt !== attempt) {
    return { status: "loading" };
  }
  return state.value;
}
