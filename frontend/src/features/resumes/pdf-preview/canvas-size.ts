/** Sharper than this is invisible on phones and only costs memory. */
export const MAX_DEVICE_PIXEL_RATIO = 3;

/**
 * Pixels one page canvas may hold. iOS Safari refuses canvases above
 * ~16.7M pixels and caps the total canvas memory, so a zoomed page stays
 * well below that.
 */
export const MAX_CANVAS_PIXELS = 8_000_000;

/**
 * The backing-store scale for a page drawn at `cssWidth` x `cssHeight`
 * CSS pixels: the screen's pixel ratio (capped), lowered when the canvas
 * would grow past MAX_CANVAS_PIXELS.
 */
export function canvasPixelRatio(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): number {
  const wanted = Math.min(
    Math.max(devicePixelRatio || 1, 1),
    MAX_DEVICE_PIXEL_RATIO,
  );
  const area = cssWidth * cssHeight;
  if (area <= 0) return wanted;
  const budget = Math.sqrt(MAX_CANVAS_PIXELS / area);
  return Math.min(wanted, budget);
}

/** Zoom levels of the viewer: 1 is "fit to width". */
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  // Snap near "fit" so a slight pinch out lands back on it.
  if (zoom < 1.08) return MIN_ZOOM;
  return Math.min(Math.round(zoom * 100) / 100, MAX_ZOOM);
}
