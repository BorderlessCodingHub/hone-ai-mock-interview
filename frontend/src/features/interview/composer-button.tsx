import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type ComposerButtonVariant = "ghost" | "primary" | "soft" | "active" | "ink";

const visualByVariant: Record<ComposerButtonVariant, string> = {
  ghost: "text-text-base group-hover:bg-mist-gray group-hover:text-ink-black",
  soft: "border border-border-hairline bg-paper-white text-ink-black group-hover:bg-mist-gray",
  primary: "bg-jade-deep text-white group-hover:bg-ink-black",
  active: "bg-jade-pale text-jade-deep",
  ink: "bg-ink-black text-white group-hover:bg-ink-black/85",
};

type ComposerButtonProps = Omit<ComponentProps<"button">, "children"> & {
  variant?: ComposerButtonVariant;
  /** Pill with a text label instead of a round icon-only button. */
  pill?: boolean;
  children: React.ReactNode;
  /** Extra classes for the visible shape (not the 44px hit area). */
  visualClassName?: string;
};

/**
 * A composer control: a 44px hit area (touch) around a smaller visible
 * shape, so the action rows stay compact without small tap targets.
 */
export function ComposerButton({
  variant = "ghost",
  pill = false,
  className,
  visualClassName,
  children,
  type = "button",
  ...props
}: ComposerButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "group inline-flex h-11 shrink-0 cursor-pointer items-center justify-center focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45",
        !pill && "w-11",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "flex h-9 items-center justify-center gap-1.5 rounded-full transition-colors group-focus-visible:ring-2 group-focus-visible:ring-jade group-focus-visible:ring-offset-1",
          pill ? "px-3.5 text-sm font-semibold" : "w-9",
          visualByVariant[variant],
          visualClassName,
        )}
      >
        {children}
      </span>
    </button>
  );
}
