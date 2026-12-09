import type { QuotaBucket } from "@/types/session-quota";

/** Above this many slots the indicator drops the dots and keeps the text. */
export const MAX_SLOT_DOTS = 6;

export type QuotaStatus =
  | { kind: "hidden" }
  | {
      kind: "available";
      limit: number;
      remaining: number;
      /** The next Start uses the last free slot (only when limit > 1). */
      isLast: boolean;
    }
  | { kind: "exhausted"; limit: number; retryAfterSeconds: number | null };

type QuotaQueryState = {
  bucket?: QuotaBucket | null;
  isLoading?: boolean;
  isError?: boolean;
};

/**
 * What the start screens should show for one bucket. Loading and errors hide
 * the notice: the server still enforces the quota (429 + toast), so a failed
 * GET must never block Start.
 */
export function getQuotaStatus({
  bucket,
  isLoading,
  isError,
}: QuotaQueryState): QuotaStatus {
  if (isLoading || isError || !bucket) {
    return { kind: "hidden" };
  }

  const limit = Math.max(0, bucket.limit);
  const remaining = Math.min(limit, Math.max(0, bucket.remaining));

  if (remaining > 0) {
    return {
      kind: "available",
      limit,
      remaining,
      isLast: remaining === 1 && limit > 1,
    };
  }

  return {
    kind: "exhausted",
    limit,
    retryAfterSeconds: bucket.retryAfterSeconds,
  };
}

/**
 * One entry per slot, free ones first, or null when there are too many slots
 * for dots to read at a glance (limits come from env, SCQ-DEC-11).
 */
export function getSlotDots(
  limit: number,
  remaining: number,
): ("free" | "used")[] | null {
  if (limit < 1 || limit > MAX_SLOT_DOTS) {
    return null;
  }

  const free = Math.min(limit, Math.max(0, remaining));
  return Array.from({ length: limit }, (_, index) =>
    index < free ? "free" : "used",
  );
}
