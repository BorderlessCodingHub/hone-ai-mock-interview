"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import type {
  InterviewMessageKind,
  SessionMessage,
} from "@/types/interview";

import { InterviewActionChip } from "./interview-action-chip";
import type { InterviewActionsCopy } from "./interview-actions-copy";
import { InterviewMessageBubble } from "./interview-message-bubble";
import { getInterviewReadyMessage } from "./interview-ready-message";
import { getMessageAction } from "./lib/interview-actions";

/** Within this distance of the end, the reader counts as at the bottom. */
const STICK_TO_BOTTOM_PX = 32;

export type DisplayMessage =
  | SessionMessage
  | {
      id: string;
      role: "human" | "ai";
      content: string;
      createdAt: string;
      kind?: InterviewMessageKind;
      streaming?: boolean;
      typing?: boolean;
    };

type InterviewMessageListProps = {
  messages: DisplayMessage[];
  showWelcome: boolean;
  onStart?: () => void;
  welcomeText?: string;
  startLabel?: string;
  hasMoreOlder?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
  /** Text for the repeat / skip / end notes (defaults to the app language). */
  actionCopy?: InterviewActionsCopy;
  /** Shown after the last message (e.g. a lost connection with Resume). */
  footer?: React.ReactNode;
};

export function InterviewMessageList({
  messages,
  showWelcome,
  onStart,
  welcomeText,
  startLabel,
  hasMoreOlder = false,
  isLoadingOlder = false,
  onLoadOlder,
  actionCopy,
  footer = null,
}: InterviewMessageListProps) {
  const { t, locale } = useAppLocale();
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isLoadingOlderChangeRef = useRef(false);
  const prevScrollHeightRef = useRef<number | null>(null);
  const hasFooter = footer !== null && footer !== false;

  function handleLoadOlder() {
    if (scrollRef.current) {
      prevScrollHeightRef.current = scrollRef.current.scrollHeight;
    }
    isLoadingOlderChangeRef.current = true;
    onLoadOlder?.();
  }

  useLayoutEffect(() => {
    const container = scrollRef.current;

    if (isLoadingOlderChangeRef.current) {
      isLoadingOlderChangeRef.current = false;
      if (container && prevScrollHeightRef.current !== null) {
        container.scrollTop += container.scrollHeight - prevScrollHeightRef.current;
      }
      prevScrollHeightRef.current = null;
      return;
    }

    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, hasFooter]);

  // The list gets shorter when the phone keyboard opens (or the composer
  // grows): a reader at the newest message keeps it in view instead of
  // letting it slide under the composer. Scrolled up, the position stays.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    let atBottom = true;
    let lastTop = container.scrollTop;
    const onScroll = () => {
      const distance =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      if (distance <= STICK_TO_BOTTOM_PX) atBottom = true;
      // Only the reader scrolling up lets go of the bottom: a smooth scroll
      // on its way down to a new message passes through "not at bottom".
      else if (container.scrollTop < lastTop) atBottom = false;
      lastTop = container.scrollTop;
    };
    const observer = new ResizeObserver(() => {
      if (atBottom) container.scrollTop = container.scrollHeight;
    });

    container.addEventListener("scroll", onScroll, { passive: true });
    observer.observe(container);
    return () => {
      container.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={scrollRef}
      // Phones: a flat, edge-to-edge transcript like a native chat; the card
      // treatment returns from sm up.
      className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-paper-white py-2 sm:space-y-4 sm:rounded-[20px] sm:p-4 sm:shadow-(--shadow-subtle-3)"
    >
      {hasMoreOlder && (
        <div className="flex justify-center pb-2">
          <button
            type="button"
            onClick={handleLoadOlder}
            disabled={isLoadingOlder}
            className="min-h-11 cursor-pointer rounded-full border border-border-hairline px-4 py-1.5 text-xs font-medium text-text-base md:min-h-0 transition-colors hover:bg-mist-gray disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            {isLoadingOlder ? t.common.loading : t.interview.chat.loadOlder}
          </button>
        </div>
      )}

      {showWelcome && (
        <div className="flex flex-col items-center justify-center gap-4 py-8 text-center sm:py-12">
          <p className="text-sm text-text-base">{welcomeText ?? t.interview.chat.welcome}</p>
          <button
            type="button"
            onClick={onStart}
            className="min-h-11 cursor-pointer rounded-full bg-jade-deep px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            {startLabel ?? getInterviewReadyMessage(locale)}
          </button>
        </div>
      )}

      {messages.map((msg) => {
        // Repeat / skip / end turns carry a marker, not an answer: show a
        // system note instead of the candidate's bubble.
        const action = getMessageAction(msg);
        if (action) {
          return (
            <InterviewActionChip
              key={msg.id}
              action={action}
              copy={actionCopy ?? t.interview.actions}
            />
          );
        }
        return (
          <InterviewMessageBubble
            key={msg.id}
            role={msg.role}
            content={msg.content}
            isStreaming={"streaming" in msg && Boolean(msg.streaming)}
            isTyping={"typing" in msg && Boolean(msg.typing)}
          />
        );
      })}

      {footer}

      <div ref={bottomRef} aria-hidden />

    </div>
  );
}
