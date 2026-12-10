"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Hourglass } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";
import type { QuotaBucket } from "@/types/session-quota";

import type { QuotaKind } from "./lib/quota-copy";
import { formatCountdown, nextSlotAt } from "./lib/quota-countdown";
import { getQuotaStatus, getSlotDots } from "./lib/quota-status";
import { useQuotaCountdown } from "./use-quota-countdown";

/** Somewhere to pick up an unfinished session; resuming never uses a slot. */
export type QuotaContinueAction =
  | { href: string; onClick?: never }
  | { onClick: () => void; href?: never };

type SessionQuotaNoticeProps = {
  kind: QuotaKind;
  bucket?: QuotaBucket | null;
  isError?: boolean;
  isLoading?: boolean;
  dataUpdatedAt?: number;
  /**
   * Id of the notice at the limit. Point the disabled Start button's
   * `aria-describedby` at it so the reason is read with the button.
   */
  id: string;
  continueAction?: QuotaContinueAction | null;
  /** `bar`: tighter card for the sticky study selection bar. */
  variant?: "panel" | "bar";
  className?: string;
};

/**
 * Session-quota status next to a Start button: a quiet "2 of 3 sessions
 * left" with slot dots while there is room, and a calm card with a live
 * countdown once every slot is used (SCQ-19..23).
 */
export function SessionQuotaNotice({
  kind,
  bucket,
  isError,
  isLoading,
  dataUpdatedAt,
  id,
  continueAction,
  variant = "panel",
  className,
}: SessionQuotaNoticeProps) {
  const { t, locale } = useAppLocale();
  const quotaCopy = t.quota;
  const status = getQuotaStatus({ bucket, isError, isLoading });
  const target =
    status.kind === "exhausted"
      ? nextSlotAt(status.retryAfterSeconds, dataUpdatedAt)
      : null;
  const secondsLeft = useQuotaCountdown(target);

  // The live region only changes with the state, never with the countdown,
  // so screen readers hear "used all 3" once and "available again" once.
  const [wasExhausted, setWasExhausted] = useState(false);
  if (status.kind === "exhausted" && !wasExhausted) {
    setWasExhausted(true);
  }
  const announcement =
    status.kind === "exhausted"
      ? quotaCopy.announceExhausted(kind, status.limit)
      : status.kind === "available" && wasExhausted
        ? quotaCopy.announceAvailableAgain(kind)
        : "";

  const liveRegion = (
    <p role="status" aria-live="polite" className="sr-only">
      {announcement}
    </p>
  );

  if (status.kind === "hidden") {
    return liveRegion;
  }

  if (status.kind === "available") {
    const dots = getSlotDots(status.limit, status.remaining);
    return (
      <>
        {liveRegion}
        <div
          className={cn(
            "flex items-center gap-2 text-xs text-text-base",
            variant === "bar" && "justify-end",
            className,
          )}
          data-testid="session-quota-available"
        >
          {dots && (
            <span className="flex items-center gap-1" aria-hidden>
              {dots.map((dot, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-1.5 w-3 rounded-full",
                    dot === "free" ? "bg-jade" : "bg-border-strong",
                  )}
                />
              ))}
            </span>
          )}
          <p>
            {status.isLast ? (
              <>
                <span className="font-semibold text-jade-deep">
                  {quotaCopy.lastOne}
                </span>
                <span aria-hidden> · </span>
                <span className="sr-only">, </span>
                {quotaCopy.remaining(status.remaining, status.limit)}
              </>
            ) : (
              quotaCopy.remaining(status.remaining, status.limit)
            )}
          </p>
        </div>
      </>
    );
  }

  const isBar = variant === "bar";
  const title = quotaCopy.exhaustedTitle(kind, status.limit);
  const countdown =
    secondsLeft == null || secondsLeft === 0 ? (
      quotaCopy.freeingUp
    ) : (
      <>
        {quotaCopy.nextIn}{" "}
        <span className="font-semibold tabular-nums text-jade-deep">
          {formatCountdown(secondsLeft, locale)}
        </span>
      </>
    );
  const explanation = (
    <>
      {quotaCopy.rolling}
      {continueAction && <> {quotaCopy.resumeIsFree(kind)}</>}
    </>
  );

  return (
    <>
      {liveRegion}
      <section
        id={id}
        aria-label={title}
        data-testid="session-quota-exhausted"
        className={cn(
          "rounded-2xl border border-jade/20 bg-jade-pale text-left motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300",
          isBar ? "px-3 py-2.5" : "p-4",
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "flex shrink-0 items-center justify-center rounded-full bg-paper-white text-jade-deep shadow-(--shadow-subtle)",
              isBar ? "mt-0.5 size-9" : "size-10",
            )}
            aria-hidden
          >
            <Hourglass className={isBar ? "h-4 w-4" : "h-[18px] w-[18px]"} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-black">{title}</p>
            {isBar ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <p className="text-sm text-text-base">{countdown}</p>
                  {continueAction && (
                    <ContinueAction
                      action={continueAction}
                      className="-my-2 -mr-1 min-h-11 px-1 hover:underline"
                    >
                      {quotaCopy.continueShortLabel(kind)}
                    </ContinueAction>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-text-base max-sm:hidden">
                  {explanation}
                </p>
              </>
            ) : (
              <p className="mt-0.5 text-sm text-text-base">{countdown}</p>
            )}
          </div>
        </div>

        {!isBar && (
          <>
            <p className="mt-3 text-xs leading-relaxed text-text-base">
              {explanation}
            </p>
            {continueAction && (
              <ContinueAction
                action={continueAction}
                className="mt-3 min-h-11 w-full justify-center rounded-full border border-jade/25 bg-paper-white px-4 hover:bg-jade-mist md:min-h-10"
              >
                {quotaCopy.continueLabel(kind)}
              </ContinueAction>
            )}
          </>
        )}
      </section>
    </>
  );
}

function ContinueAction({
  action,
  className,
  children,
}: {
  action: QuotaContinueAction;
  className?: string;
  children: ReactNode;
}) {
  const classes = cn(
    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full text-sm font-semibold whitespace-nowrap text-jade-deep transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
    className,
  );
  const content = (
    <>
      {children}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </>
  );

  return action.href ? (
    <Link href={action.href} className={classes}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={action.onClick} className={classes}>
      {content}
    </button>
  );
}
