import type * as PdfJs from "pdfjs-dist";

export type PdfJsModule = typeof PdfJs;
export type PdfDocument = PdfJs.PDFDocumentProxy;

let pdfJs: Promise<PdfJsModule> | null = null;

/**
 * pdf.js, loaded on first use only (it is ~500 kB plus a ~1.3 MB worker),
 * so it never weighs on the app's initial bundle.
 *
 * The legacy build ships core-js polyfills: the modern one calls APIs
 * (Map#getOrInsertComputed, Math.sumPrecise) that iOS Safari 17/18 lack.
 * The worker is a bundler-emitted module worker (`new Worker(new URL())`),
 * so its URL carries the basePath / asset prefix like any other chunk and
 * is served from the same origin on Cloudflare.
 */
export function loadPdfJs(): Promise<PdfJsModule> {
  pdfJs ??= import("pdfjs-dist/legacy/build/pdf.mjs")
    .then((module) => {
      if (!module.GlobalWorkerOptions.workerPort) {
        module.GlobalWorkerOptions.workerPort = new Worker(
          new URL(
            "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
            import.meta.url,
          ),
          { type: "module" },
        );
      }
      return module;
    })
    .catch((error: unknown) => {
      // A failed chunk load (offline, deploy in between) may succeed later.
      pdfJs = null;
      throw error;
    });
  return pdfJs;
}
