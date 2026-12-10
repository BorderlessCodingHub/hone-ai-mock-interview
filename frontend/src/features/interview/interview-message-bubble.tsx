import { Bot, Check, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { cn } from "@/lib/utils";

type InterviewMessageBubbleProps = {
  role: "human" | "ai";
  content: string;
  isStreaming?: boolean;
  isTyping?: boolean;
};

/**
 * Fenced code (e.g. a code-mode answer) keeps its indentation on a matte-black block: no wrapping
 * (it scrolls sideways instead), monospace, and none of the inline-code chip
 * styling on the block's inner <code>.
 */
export const codeBlockClassName =
  "[&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:whitespace-pre [&_pre]:rounded-lg [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:leading-snug [&_pre]:[tab-size:2] [&_pre]:bg-[#171717] [&_pre]:text-[#ececec] [&_pre_code]:rounded-none [&_pre_code]:bg-transparent [&_pre_code]:p-0";

export const markdownClassName = {
  shared: cn(
    "max-w-none space-y-2 text-sm leading-relaxed [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-4 [&_strong]:font-semibold [&_code]:rounded [&_code]:px-1 [&_code]:py-0.5",
    codeBlockClassName,
  ),
  human:
    "text-white [&_a]:text-white [&_a]:underline [&_code]:bg-white/20",
  ai: "text-ink-black [&_code]:bg-mist-gray",
  /** Code styling for markdown on a mist-gray card (review, feedback). */
  codeOnMist: cn(
    "[&_code]:rounded [&_code]:bg-paper-white [&_code]:px-1 [&_code]:py-0.5",
    codeBlockClassName,
  ),
} as const;

export function InterviewMessageBubble({
  role,
  content,
  isStreaming = false,
  isTyping = false,
}: InterviewMessageBubbleProps) {
  const { t } = useAppLocale();
  const isHuman = role === "human";

  return (
    <div
      className={cn("flex gap-3", isHuman ? "justify-end" : "justify-start")}
    >
      {!isHuman && (
        <div className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-jade-pale text-jade-deep md:flex">
          <Bot className="size-4" />
        </div>
      )}

      <div
        className={cn(
          "min-w-0 max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
          isHuman
            ? "rounded-tr-md bg-jade-deep text-white"
            : "rounded-tl-md border border-border-hairline bg-paper-white text-ink-black",
        )}
      >
        {isTyping ? (
          <div className="flex items-center gap-1.5 py-0.5">
            <span className="size-2 animate-pulse rounded-full bg-slate-gray/55" />
            <span className="size-2 animate-pulse rounded-full bg-slate-gray/55 [animation-delay:150ms]" />
            <span className="size-2 animate-pulse rounded-full bg-slate-gray/55 [animation-delay:300ms]" />
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div
              className={cn(
                markdownClassName.shared,
                isHuman ? markdownClassName.human : markdownClassName.ai,
              )}
            >
              <ReactMarkdown
                remarkPlugins={isHuman ? [remarkBreaks] : undefined}
              >
                {content}
              </ReactMarkdown>
            </div>
            {isStreaming && (
              <span className="mt-1 inline-flex items-center gap-1 text-xs text-text-base">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t.interview.chat.interviewerTyping}
              </span>
            )}
          </div>
        )}
      </div>

      {isHuman && (
        <div className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-ink-black text-white md:flex">
          <Check className="size-4" />
        </div>
      )}
    </div>
  );
}
