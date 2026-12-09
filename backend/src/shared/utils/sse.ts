import type { Response } from "express";

export type SseEvent = "token" | "meta" | "error";

export function writeEvent(
  res: Response,
  event: SseEvent,
  data: unknown,
): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
  (res as any).flush?.();
}

export function writeDone(res: Response): void {
  res.write("data: [DONE]\n\n");
  (res as any).flush?.();
}

/** Interval between keep-alive comments on an open stream. */
export const SSE_HEARTBEAT_INTERVAL_MS = 15_000;

/**
 * Sends an SSE comment (`: ping`) every interval until stopped, so proxies
 * and mobile networks do not drop a stream that is silent while the model
 * thinks (reasoning models can send nothing for tens of seconds). Clients
 * ignore comment lines. Returns the stop function; it is safe to call more
 * than once, and nothing is written once the response has ended.
 */
export function startHeartbeat(
  res: Response,
  intervalMs = SSE_HEARTBEAT_INTERVAL_MS,
): () => void {
  const timer = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      clearInterval(timer);
      return;
    }
    res.write(": ping\n\n");
    (res as any).flush?.();
  }, intervalMs);
  timer.unref?.();

  return () => clearInterval(timer);
}
