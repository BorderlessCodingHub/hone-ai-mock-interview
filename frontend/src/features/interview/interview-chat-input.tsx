import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { CodeXml, Maximize2, Minimize2 } from "lucide-react";

import { InterviewMicControl } from "@/features/interview/interview-mic-control";
import { InterviewVoiceReview } from "@/features/interview/interview-voice-review";
import {
  applyTextEdit,
  enterSends,
  formatAnswer,
  indentSelection,
  insertCodeFence,
  insertNewlineWithIndent,
  isInsideCodeFence,
  outdentSelection,
  type TextEdit,
} from "@/features/interview/lib/code-answer";
import {
  insertTranscript,
  type DraftSelection,
} from "@/features/interview/lib/insert-transcript";
import { useVoiceAnswer } from "@/features/interview/use-voice-answer";
import { cn } from "@/lib/utils";

type InterviewChatInputProps = {
  draft: string;
  onDraftChange: (value: string) => void;
  /** Receives the message to send: the trimmed markdown answer. */
  onSubmit: (content: string) => void;
  canSend: boolean;
  isStreaming: boolean;
  isFinished: boolean;
  locale?: "en" | "pt";
  /**
   * With `locale`, enables voice answers: each transcript is reviewed in a
   * panel above the composer and only reaches the draft when used.
   */
  getAccessToken?: () => Promise<string | null>;
  /** Blocks typing and starting a recording (e.g. while the AI replies). */
  sttBlocked?: boolean;
  /**
   * Full-height editing: the parent hides the transcript while this is true
   * so the composer can take the whole chat pane. Without
   * `onExpandedChange` there is no expand button.
   */
  isExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
};

/** Touch screens: the same media query as the `pointer-coarse` hints. */
const COARSE_POINTER_QUERY = "(pointer: coarse)";

function subscribeToCoarsePointer(onChange: () => void) {
  const query = window.matchMedia(COARSE_POINTER_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Whether the main pointer is a finger. Phone keyboards have no Shift+Enter,
 * so there Return always adds a line and the Send button sends.
 */
function useIsCoarsePointer() {
  return useSyncExternalStore(
    subscribeToCoarsePointer,
    () => window.matchMedia(COARSE_POINTER_QUERY).matches,
    () => false,
  );
}

const toolButtonClassName =
  "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 md:size-8";

export function InterviewChatInput({
  draft,
  onDraftChange,
  onSubmit,
  canSend,
  isStreaming,
  isFinished,
  locale,
  getAccessToken,
  sttBlocked = false,
  isExpanded = false,
  onExpandedChange,
}: InterviewChatInputProps) {
  const inputId = useId();
  const hintId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const micButtonRef = useRef<HTMLButtonElement>(null);
  const pendingSelectionRef = useRef<[number, number] | null>(null);
  // The caret / selection the candidate left in the draft, for inserting a
  // transcript there. Only valid while the draft still holds `value`.
  const lastSelectionRef = useRef<
    (DraftSelection & { value: string }) | null
  >(null);
  // Esc then Tab leaves the field: Tab indents inside code blocks, so
  // keyboard users need a way out.
  const tabReleasedRef = useRef(false);
  const [isCaretInCode, setIsCaretInCode] = useState(false);
  const hasSpeechToText = Boolean(locale && getAccessToken);
  const voice = useVoiceAnswer({ locale: locale ?? "en", getAccessToken });
  const isVoicePanelOpen =
    hasSpeechToText && (voice.phase === "review" || voice.phase === "error");
  // Typing stays open while recording or reviewing a transcript.
  const isInputDisabled = !canSend || sttBlocked;
  // A transcript (or audio) still waiting for a decision holds Send, so it is
  // never sent or dropped without the candidate choosing.
  const sendBlockedHint = !voice.isPending
    ? null
    : voice.phase === "review"
      ? voice.copy.sendAfterReview
      : voice.phase === "error"
        ? voice.copy.sendAfterError
        : voice.copy.sendAfterRecording;
  const voiceStatus =
    voice.phase === "recording"
      ? voice.copy.recording
      : voice.phase === "recorded"
        ? voice.copy.recorded
        : voice.phase === "transcribing"
          ? voice.copy.transcribing
          : voice.phase === "review"
            ? voice.copy.reviewReady
            : "";
  const isCoarsePointer = useIsCoarsePointer();

  // On touch screens the candidate speaks rather than types while
  // recording: close the keyboard once the mic is on, which also leaves room
  // for the transcript panel. (The tap itself keeps focus, see onMouseDown.)
  useEffect(() => {
    if (voice.phase !== "recording" || !isCoarsePointer) return;
    if (document.activeElement === textareaRef.current) {
      textareaRef.current?.blur();
    }
  }, [voice.phase, isCoarsePointer]);
  const isEnterSend = !isCoarsePointer && enterSends(draft);
  const canExpand = Boolean(onExpandedChange) && !isFinished;
  const placeholder = canSend
    ? "Type your answer…"
    : isFinished
      ? "Interview finished"
      : isStreaming
        ? "AI is responding…"
        : "Cannot send right now";

  // Grow with the content up to the CSS max-height; the rest scrolls.
  // Expanded, CSS stretches the field over the pane instead.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (isExpanded) {
      el.style.height = "";
    } else {
      el.style.height = "0px";
      el.style.height = `${el.scrollHeight}px`;
    }

    const selection = pendingSelectionRef.current;
    if (selection) {
      pendingSelectionRef.current = null;
      el.setSelectionRange(selection[0], selection[1]);
    }
  }, [draft, isExpanded]);

  function setExpanded(expanded: boolean) {
    onExpandedChange?.(expanded);
    textareaRef.current?.focus();
  }

  function submit() {
    const content = formatAnswer(draft);
    if (isInputDisabled || voice.isPending || !content) return;
    lastSelectionRef.current = null;
    onSubmit(content);
    // Back to the transcript to read the interviewer's reply.
    if (isExpanded) onExpandedChange?.(false);
  }

  function syncCaret(el: HTMLTextAreaElement) {
    setIsCaretInCode(isInsideCodeFence(el.value, el.selectionStart));
    lastSelectionRef.current = {
      value: el.value,
      start: el.selectionStart,
      end: el.selectionEnd,
    };
  }

  /**
   * Adds an accepted transcript at the caret the candidate left in the draft
   * (or at the end), outside any code block. On desktop it goes through the
   * focused field so Ctrl+Z undoes it; on touch screens the field is not
   * focused, so the keyboard does not pop up over the chat.
   */
  function insertAcceptedTranscript(text: string) {
    const el = textareaRef.current;
    const remembered = lastSelectionRef.current;
    const selection = remembered?.value === draft ? remembered : null;
    const edit = insertTranscript(draft, text, selection);

    if (el && !isCoarsePointer && !el.disabled) {
      el.focus();
      applyEdit(el, edit);
      return;
    }
    const next = applyTextEdit(draft, edit);
    lastSelectionRef.current = {
      value: next,
      start: edit.selectionStart,
      end: edit.selectionEnd,
    };
    onDraftChange(next);
  }

  /** After the review panel closes, keep keyboard focus in the composer. */
  function focusAfterReview() {
    requestAnimationFrame(() => {
      if (document.activeElement === textareaRef.current) return;
      if (isCoarsePointer || textareaRef.current?.disabled) {
        micButtonRef.current?.focus();
      } else {
        textareaRef.current?.focus();
      }
    });
  }

  /**
   * Applies an editing shortcut through the browser's own text insertion so
   * Ctrl+Z still undoes it; falls back to a controlled update elsewhere.
   */
  function applyEdit(el: HTMLTextAreaElement, edit: TextEdit) {
    const expected = applyTextEdit(el.value, edit);
    if (expected === el.value) {
      // Nothing to change (e.g. Shift+Tab on an unindented line): keep the
      // undo history clean and only move the caret.
      el.setSelectionRange(edit.selectionStart, edit.selectionEnd);
      return;
    }
    el.setSelectionRange(edit.start, edit.end);
    const inserted =
      typeof document.execCommand === "function" &&
      document.execCommand("insertText", false, edit.text);
    if (inserted && el.value === expected) {
      el.setSelectionRange(edit.selectionStart, edit.selectionEnd);
      syncCaret(el);
      return;
    }
    pendingSelectionRef.current = [edit.selectionStart, edit.selectionEnd];
    onDraftChange(expected);
    setIsCaretInCode(isInsideCodeFence(expected, edit.selectionStart));
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Keys that confirm an IME composition (e.g. Enter picking a Japanese or
    // Chinese candidate) belong to the IME: never send or edit on them.
    // Safari reports the confirming Enter with isComposing false but
    // keyCode 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;

    const el = event.currentTarget;
    const tabReleased = tabReleasedRef.current;
    tabReleasedRef.current = false;
    const inCode = isInsideCodeFence(el.value, el.selectionStart);

    if (event.key === "Escape") {
      if (inCode) tabReleasedRef.current = true;
      if (isExpanded) {
        event.preventDefault();
        setExpanded(false);
      }
      return;
    }

    if (event.key === "Enter") {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        submit();
        return;
      }
      if (event.shiftKey || event.altKey) return;
      if (inCode) {
        event.preventDefault();
        applyEdit(
          el,
          insertNewlineWithIndent(el.value, el.selectionStart, el.selectionEnd),
        );
        return;
      }
      // A one-line answer sends (not on touch screens, where Return is the
      // only way to start a new paragraph); otherwise the browser adds the
      // new line.
      if (!isCoarsePointer && enterSends(el.value)) {
        event.preventDefault();
        submit();
      }
      return;
    }

    if (event.key === "Tab" && inCode && !tabReleased && !event.altKey) {
      event.preventDefault();
      const { selectionStart, selectionEnd, value } = el;
      applyEdit(
        el,
        event.shiftKey
          ? outdentSelection(value, selectionStart, selectionEnd)
          : indentSelection(value, selectionStart, selectionEnd),
      );
    }
  }

  function insertCodeBlock() {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    applyEdit(el, insertCodeFence(el.value, el.selectionStart, el.selectionEnd));
  }

  return (
    // A finished interview's composer is permanently disabled; on phones it
    // only steals height from the transcript, so it is hidden there.
    <div
      // Tapping a composer button (mic, stop, transcribe, the transcript
      // panel's actions) while typing in the answer or the transcript edit
      // box must not blur that field first: on phones that brings the tab
      // bar back and moves the button mid-tap, so the tap is lost.
      onMouseDown={(event) => {
        const active = document.activeElement;
        if (
          active instanceof HTMLTextAreaElement &&
          event.currentTarget.contains(active) &&
          (event.target as Element).closest("button")
        ) {
          event.preventDefault();
        }
      }}
      className={cn(
        "mt-2 space-y-1.5 sm:mt-4",
        isFinished && "max-md:hidden",
        isExpanded && "flex min-h-0 flex-1 flex-col",
      )}
    >
      {hasSpeechToText && (
        <>
          <InterviewVoiceReview
            voice={voice}
            onUse={insertAcceptedTranscript}
            onClose={focusAfterReview}
            canRecord={canSend && !isStreaming && !sttBlocked}
          />
          {/* Recording, transcribing and "ready to review" are announced
              here; errors announce themselves (role="alert"). */}
          <p className="sr-only" role="status" data-testid="voice-status">
            {voiceStatus}
          </p>
        </>
      )}
      <div className="flex items-center gap-2">
        <p
          className="min-w-0 flex-1 truncate text-xs text-text-base"
          // Always a live region so "AI is responding…" is announced; the
          // key hints are aria-hidden (the textarea describes them).
          role="status"
        >
          {isStreaming ? (
            "AI is responding…"
          ) : sendBlockedHint ? (
            <span aria-hidden className="font-medium text-jade-deep">
              {sendBlockedHint}
            </span>
          ) : isEnterSend ? (
            <span aria-hidden className="pointer-coarse:hidden">
              Enter to send · Shift+Enter for a new line
            </span>
          ) : (
            <span aria-hidden>
              <span className="pointer-coarse:hidden">
                Ctrl/⌘+Enter to send
                {isCaretInCode && " · Tab indents · Esc then Tab to leave"}
              </span>
              <span className="pointer-fine:hidden">
                Enter adds a line · tap Send
              </span>
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={insertCodeBlock}
          // Keep the textarea focused (and the phone keyboard up).
          onMouseDown={(e) => e.preventDefault()}
          disabled={isInputDisabled}
          aria-label="Insert code block"
          title="Insert code block"
          className={cn(
            toolButtonClassName,
            "border-border-hairline bg-paper-white text-text-base hover:text-ink-black",
          )}
        >
          <CodeXml className="size-5 md:size-4" aria-hidden />
        </button>
        {canExpand && (
          <button
            type="button"
            onClick={() => setExpanded(!isExpanded)}
            onMouseDown={(e) => e.preventDefault()}
            aria-pressed={isExpanded}
            aria-label="Expand editor"
            title={isExpanded ? "Collapse editor (Esc)" : "Expand editor"}
            className={cn(
              toolButtonClassName,
              isExpanded
                ? "border-jade-deep bg-jade-pale text-jade-deep"
                : "border-border-hairline bg-paper-white text-text-base hover:text-ink-black",
            )}
          >
            {isExpanded ? (
              <Minimize2 className="size-5 md:size-4" aria-hidden />
            ) : (
              <Maximize2 className="size-5 md:size-4" aria-hidden />
            )}
          </button>
        )}
      </div>
      <p id={hintId} className="sr-only">
        {isEnterSend
          ? "Enter sends. Shift+Enter adds a new line."
          : "Enter adds a new line. Press Control or Command plus Enter to send."}{" "}
        The code button inserts a code block.
        {isCaretInCode &&
          " Inside a code block, Tab indents and Shift+Tab outdents. To leave the field with the keyboard, press Escape, then Tab."}
        {isExpanded && " The editor is expanded; press Escape to collapse it."}
        {sendBlockedHint && ` ${sendBlockedHint}.`}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={cn("flex items-end gap-2", isExpanded && "min-h-0 flex-1")}
      >
        <label htmlFor={inputId} className="sr-only">
          Interview response
        </label>
        <textarea
          ref={textareaRef}
          id={inputId}
          rows={1}
          value={draft}
          onChange={(e) => {
            onDraftChange(e.target.value);
            syncCaret(e.target);
          }}
          onSelect={(e) => syncCaret(e.currentTarget)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={isInputDisabled}
          aria-busy={isStreaming}
          aria-describedby={hintId}
          enterKeyHint={isEnterSend ? "send" : "enter"}
          className={cn(
            // 16px on phones keeps iOS from zooming in.
            "min-h-11 min-w-0 flex-1 resize-none overflow-y-auto rounded-2xl border border-border-hairline bg-paper-white px-4 py-2.5 text-base text-ink-black [font-variant-ligatures:none] [tab-size:2] placeholder:text-text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2 disabled:opacity-50 md:text-sm",
            isExpanded
              ? "self-stretch"
              : // --app-height is the area above an open iOS keyboard. The
                // transcript panel takes room above the field, so the field
                // grows less while it is open: on a phone the composer would
                // otherwise slide under the tab bar.
                isVoicePanelOpen
                ? "max-h-[calc(var(--app-height,100dvh)*0.2)]"
                : "max-h-[calc(var(--app-height,100dvh)*0.4)]",
          )}
        />
        {hasSpeechToText && (
          <InterviewMicControl
            ref={micButtonRef}
            voice={voice}
            isStartDisabled={!canSend || isStreaming || sttBlocked}
          />
        )}
        <button
          type="submit"
          // Keep focus in the textarea while tapping Send. Blurring it first
          // brings the phone tab bar back and shifts the composer mid-tap, so
          // the tap could land outside the button.
          onMouseDown={(event) => event.preventDefault()}
          disabled={isInputDisabled || voice.isPending || !draft.trim()}
          title={sendBlockedHint ?? undefined}
          className="flex min-h-11 min-w-18 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-jade-deep px-4 py-2.5 sm:min-w-22 text-sm font-semibold text-white transition-colors hover:bg-ink-black disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
        >
          Send
        </button>
      </form>
    </div>
  );
}
