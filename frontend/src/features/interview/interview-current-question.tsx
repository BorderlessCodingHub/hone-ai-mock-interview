"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, MessageSquareText } from "lucide-react";
import ReactMarkdown from "react-markdown";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

import { markdownClassName } from "./interview-message-bubble";
import { findQuestionStart, type QuestionBlock } from "./lib/question-start";

/** A rendered block's prose, leaving out code (whose "?" is no question). */
function toQuestionBlock(block: HTMLElement): QuestionBlock {
  if (block.tagName === "PRE") {
    return { text: block.textContent ?? "", isCode: true };
  }
  const prose = block.cloneNode(true) as HTMLElement;
  prose.querySelectorAll("code").forEach((code) => code.remove());
  return { text: prose.textContent ?? "", isCode: false };
}

type InterviewCurrentQuestionProps = {
  content: string;
  /** What the question is about (a study topic), after the title if it fits. */
  label?: string;
};

/**
 * The interviewer's latest question, pinned at the top of the chat (outside
 * the scrolling history) so it stays readable while the candidate writes a
 * long answer. Opens on the question itself (skipping the feedback that
 * precedes it), collapsed to ~3 lines; a toggle appears only when the text
 * overflows.
 */
export function InterviewCurrentQuestion({
  content,
  label,
}: InterviewCurrentQuestionProps) {
  const { t } = useAppLocale();
  const copy = t.interview.currentQuestion;
  const headingId = useId();
  const bodyId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);

  // The AI usually sends feedback on the previous answer before the next
  // question, so open the card on the question: collapsed, it is what shows;
  // expanded, the feedback is a scroll up.
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;

    const scrollToQuestion = () => {
      const blocks = Array.from(el.children) as HTMLElement[];
      const start = blocks[findQuestionStart(blocks.map(toQuestionBlock))];
      const top = start ? start.offsetTop : 0;
      // A question shorter than the box cannot scroll to the top on its own
      // (the feedback above would peek in): pad the end so it can.
      el.style.paddingBottom = "";
      const shortfall = top - (el.scrollHeight - el.clientHeight);
      if (shortfall > 0) el.style.paddingBottom = `${shortfall}px`;
      el.scrollTop = top;
    };
    scrollToQuestion();
    if (isExpanded) return;

    const measure = () => {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
      scrollToQuestion();
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [content, isExpanded]);

  return (
    <section
      aria-labelledby={headingId}
      data-pinned-question=""
      // When the document scrolls (phones in a browser tab) the chat wraps
      // it in a sticky band that brings the spacing below.
      className="mb-2 shrink-0 rounded-2xl border border-border-hairline bg-paper-white px-4 py-2.5 shadow-(--shadow-subtle-3) sm:mb-4 doc-scroll:mb-0"
    >
      <div className="flex items-center justify-between gap-2">
        <h3
          id={headingId}
          className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-jade-deep"
        >
          <MessageSquareText className="size-3.5 shrink-0" aria-hidden />
          <span className="shrink-0">{copy.title}</span>
          {label && (
            <span className="truncate font-medium text-text-base" title={label}>
              <span aria-hidden>· </span>
              {label}
            </span>
          )}
        </h3>
        {(isOverflowing || isExpanded) && (
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-controls={bodyId}
            className="-my-1 inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-medium text-text-base transition-colors hover:text-ink-black md:min-h-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            {isExpanded ? copy.showLess : copy.showMore}
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform",
                isExpanded && "rotate-180",
              )}
              aria-hidden
            />
          </button>
        )}
      </div>

      <div
        ref={bodyRef}
        id={bodyId}
        data-pinned-question-body=""

        // Expanded text scrolls, so make it reachable by keyboard.
        tabIndex={isExpanded ? 0 : undefined}
        className={cn(
          // relative: block offsetTop is measured from this scroll box.
          "relative mt-1",
          markdownClassName.shared,
          markdownClassName.ai,
          isExpanded
            ? "max-h-[35vh] overflow-y-auto overscroll-contain rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade md:max-h-64"
            : "max-h-[4.25rem] overflow-hidden",
          !isExpanded &&
            isOverflowing &&
            "[mask-image:linear-gradient(to_bottom,black_60%,transparent)]",
        )}
      >
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
    </section>
  );
}
