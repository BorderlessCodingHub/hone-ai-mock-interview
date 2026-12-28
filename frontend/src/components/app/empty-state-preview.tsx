import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// Faint sketches of what an empty area will hold once the user has data.
// They are decorative (the empty state's text says what will appear), so
// they never carry numbers and stay low contrast: they must not read as data.

/** A dashed frame with a "Preview" tag around ghost visuals. */
export function EmptyStatePreview({
  label,
  children,
  className,
}: {
  /** Short tag, e.g. "Preview", so the sketch is never mistaken for data. */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-testid="empty-state-preview"
      className={cn(
        "relative rounded-2xl border border-dashed border-smoke-gray/50 bg-fog-white/70 px-4 pt-7 pb-4 text-left select-none",
        className,
      )}
    >
      <span className="manrope absolute top-2 left-3 rounded-full bg-mist-gray px-2 py-0.5 text-[10px] font-medium tracking-wide text-slate-gray uppercase">
        {label}
      </span>
      <div className="opacity-70">{children}</div>
    </div>
  );
}

/** A label line and an empty progress bar. */
export function GhostProgress() {
  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between gap-3">
        <span className="block h-5 w-12 rounded-md bg-border-hairline" />
        <span className="block h-2.5 w-24 rounded-full bg-border-hairline" />
      </div>
      <span className="block h-2.5 w-full rounded-full bg-mist-gray ring-1 ring-border-hairline ring-inset" />
    </div>
  );
}

const BAR_HEIGHTS = [30, 55, 40, 70, 50, 85];

/** Six faint weekly bars on a baseline. */
export function GhostBars({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "grid h-20 grid-cols-6 items-end gap-1.5 border-b border-border-hairline",
        className,
      )}
    >
      {BAR_HEIGHTS.map((height, index) => (
        <span
          key={index}
          className="mx-auto block w-full max-w-8 rounded-t-[4px] bg-jade-mist"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  );
}

/** List rows: a dot, two text lines and a trailing pill. */
export function GhostRows({ rows = 3 }: { rows?: number }) {
  return (
    <ul className="divide-y divide-border-hairline">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="flex items-center gap-3 py-2.5">
          <span className="block size-7 shrink-0 rounded-full bg-mist-gray" />
          <span className="min-w-0 flex-1 space-y-1.5">
            <span
              className="block h-2.5 rounded-full bg-border-hairline"
              style={{ width: `${70 - index * 12}%` }}
            />
            <span className="block h-2 w-1/3 rounded-full bg-mist-gray" />
          </span>
          <span className="block h-5 w-14 shrink-0 rounded-full bg-jade-pale" />
        </li>
      ))}
    </ul>
  );
}

/** Topic cards: a priority dot, a title line and two body lines each. */
export function GhostCards({ count = 2 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="space-y-2 rounded-xl bg-paper-white p-3 ring-1 ring-border-hairline"
        >
          <span className="flex items-center gap-1.5">
            <span
              className={cn(
                "block size-2 rounded-full",
                index === 0 ? "bg-jade-light" : "bg-smoke-gray/40",
              )}
            />
            <span className="block h-2 w-10 rounded-full bg-mist-gray" />
          </span>
          <span className="block h-2.5 w-4/5 rounded-full bg-border-hairline" />
          <span className="block h-2 w-full rounded-full bg-mist-gray" />
          <span className="block h-2 w-3/5 rounded-full bg-mist-gray" />
        </div>
      ))}
    </div>
  );
}
