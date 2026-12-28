import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The primary call to action of an empty state, as a link or button. */
export const appEmptyStateActionClass =
  "manrope inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-jade-deep bg-jade-deep px-5 text-sm font-medium text-paper-white transition-colors hover:border-ink-black hover:bg-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";

type AppEmptyStateProps = {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  /**
   * A faint sketch of what will fill this space (see `EmptyStatePreview`).
   * Decorative: it is hidden from assistive tech.
   */
  preview?: ReactNode;
  /** Width of the preview slot; defaults to `max-w-sm`. */
  previewClassName?: string;
  headingLevel?: 1 | 2 | 3;
  compact?: boolean;
  className?: string;
};

export function AppEmptyState({
  title,
  description,
  icon,
  action,
  preview,
  previewClassName,
  headingLevel = 2,
  compact = false,
  className,
}: AppEmptyStateProps) {
  const Heading = headingLevel === 1 ? "h1" : headingLevel === 2 ? "h2" : "h3";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-2 px-4 py-8" : "gap-3 px-6 py-12",
        preview && !compact && "pt-6 sm:pt-8",
        className,
      )}
    >
      {preview && (
        <div
          aria-hidden="true"
          className={cn("mb-1 w-full max-w-sm", previewClassName)}
        >
          {preview}
        </div>
      )}
      {icon && (
        <div
          className="flex size-12 items-center justify-center rounded-full bg-jade-mist text-jade-deep"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <div className="max-w-md">
        <Heading className="text-base font-semibold text-balance text-ink-black">
          {title}
        </Heading>
        {description && (
          <p className="mt-1.5 text-sm leading-6 text-text-base text-pretty">
            {description}
          </p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
