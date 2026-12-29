"use client";

import { motion, useReducedMotion } from "motion/react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { formatNumber } from "@/features/app-locale/lib/format";
import { cn } from "@/lib/utils";

export type MiniBar = {
  key: string;
  /** Under the bar. */
  label: string;
  /** For the hover title and screen readers. */
  description: string;
  value: number;
  isCurrent?: boolean;
};

/**
 * One-series bars (same look as the practice rhythm chart): 4px rounded
 * tops on a hairline baseline, the current period darker, the count above
 * each bar that has one.
 */
export function MiniBars({
  bars,
  ariaLabel,
  testId,
}: {
  bars: MiniBar[];
  ariaLabel: string;
  testId?: string;
}) {
  const { locale } = useAppLocale();
  const reduceMotion = useReducedMotion();
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const columns = {
    gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))`,
  };

  return (
    <div className="space-y-1.5" data-testid={testId}>
      <ol
        aria-label={ariaLabel}
        className="grid h-24 items-end gap-0.5 border-b border-border-hairline"
        style={columns}
      >
        {bars.map((bar, index) => (
          <li
            key={bar.key}
            title={bar.description}
            aria-label={bar.description}
            className="flex h-full flex-col items-center justify-end gap-1 px-0.5"
          >
            {bar.value > 0 && (
              <span
                aria-hidden="true"
                className="manrope text-[11px] font-medium text-ink-black"
              >
                {formatNumber(locale, bar.value)}
              </span>
            )}
            {bar.value > 0 ? (
              <motion.span
                aria-hidden="true"
                className={cn(
                  "block w-full max-w-9 origin-bottom rounded-t-[4px]",
                  bar.isCurrent ? "bg-jade-deep" : "bg-jade",
                )}
                style={{ height: `${(bar.value / max) * 75}%` }}
                initial={{ scaleY: reduceMotion ? 1 : 0 }}
                animate={{ scaleY: 1 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.5,
                  delay: reduceMotion ? 0 : index * 0.04,
                  ease: "easeOut",
                }}
              />
            ) : (
              <span
                aria-hidden="true"
                className="block h-0.5 w-full max-w-9 bg-border-hairline"
              />
            )}
          </li>
        ))}
      </ol>
      <div
        aria-hidden="true"
        className="manrope grid gap-0.5 text-center text-[10px] leading-tight text-text-base"
        style={columns}
      >
        {bars.map((bar) => (
          <span
            key={bar.key}
            className={cn(
              "min-w-0 break-words",
              bar.isCurrent && "font-semibold text-ink-black",
            )}
          >
            {bar.label}
          </span>
        ))}
      </div>
    </div>
  );
}
