"use client";

import type { ReactNode } from "react";

import { PdfPageCanvas } from "./pdf-page-canvas";
import { usePdfDocument } from "./use-pdf-document";

/**
 * The first page of a PDF as a small decorative thumbnail (`width` CSS
 * pixels); `fallback` while it opens or when it cannot be read.
 */
export function PdfFirstPageThumbnail({
  load,
  width,
  fallback,
}: {
  load: () => Promise<Blob>;
  width: number;
  fallback: ReactNode;
}) {
  const pdf = usePdfDocument(load);
  if (pdf.status !== "ready" || pdf.pages.length === 0) return fallback;
  return (
    <PdfPageCanvas
      doc={pdf.doc}
      pageNumber={1}
      size={pdf.pages[0]}
      width={width}
      className="rounded-[3px] shadow-[0_1px_3px_rgba(23,25,28,0.18)] ring-1 ring-border-hairline"
    />
  );
}
