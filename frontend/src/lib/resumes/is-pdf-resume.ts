/** Only PDFs can be previewed (a .tex source has no rendered pages). */
export function isPdfResumeName(name: string): boolean {
  return name.trim().toLowerCase().endsWith(".pdf");
}
