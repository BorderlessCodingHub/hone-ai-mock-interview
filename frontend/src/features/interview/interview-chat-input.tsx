import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ArrowUp, CodeXml, Maximize2, Minimize2, WifiOff } from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { ComposerButton } from "@/features/interview/composer-button";
import {
  InterviewMicControl,
  isVoiceBarPhase,
} from "@/features/interview/interview-mic-control";
import { InterviewVoiceReview } from "@/features/interview/interview-voice-review";
import {
  applyTextEdit,
  enterSends,
  formatAnswer,
  indentSelection,
  insertNewlineWithIndent,
  isInCodeBlock,
  isInsideCodeFence,
  outdentSelection,
  toggleCodeFence,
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
  /**
   * A row rendered just above the composer card (the interview's
   * Repeat / Skip / End). Gets whether a voice answer still waits for a
   * decision, since that state lives here.
   */
  renderToolbar?: (state: { isVoicePending: boolean }) => React.ReactNode;
  /**
   * A saved draft was put back: a quiet "Draft restored · Discard" line
   * above the composer (never a blocking prompt).
   */
  restoredDraft?: {
    label: string;
    discard: string;
    discardLabel: string;
    onDiscard: () => void;
  } | null;
  /**
   * No connection: a slim banner above the composer and Send held with
   * `hint` as the reason. Typing (and the draft) stay open.
   */
  offline?: { banner: string; hint: string } | null;
  /**
   * Send held for this reason (e.g. a lost reply waiting for Resume), shown
   * where the key hints go. Typing (and the draft) stay open.
   */
  sendHold?: string | null;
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
  renderToolbar,
  restoredDraft = null,
  offline = null,
  sendHold = null,
}: InterviewChatInputProps) {
  const inputId = useId();
  const hintId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const micButtonRef = useRef<HTMLButtonElement>(null);
  const pendingSelectionRef = useRef<[number, number] | null>(null);
  // The caret / selection the candidate left in the draft, for inserting a
  // transcript there. Only valid while the draft still holds `value`.
  const lastSelectionRef = useRef<(DraftSelection & { value: string }) | null>(
    null,
  );
  // Esc then Tab leaves the field: Tab indents inside code blocks, so
  // keyboard users need a way out.
  const tabReleasedRef = useRef(false);
  // Where the caret was in which draft, for the code-block hints and the
  // </> toggle. Stale once the draft changes without the field (e.g. sent).
  const [caret, setCaret] = useState<{ value: string; position: number }>({
    value: "",
    position: 0,
  });
  const caretPosition = caret.value === draft ? caret.position : null;
  // Tab indents only between the fences.
  const isCaretInCode =
    caretPosition !== null && isInsideCodeFence(draft, caretPosition);
  // The </> button leaves the block from its fence lines too.
  const isCaretInBlock =
    caretPosition !== null && isInCodeBlock(draft, caretPosition);
  // Labels follow the app language; `locale` (the interview language) only
  // turns voice answers on.
  const { t } = useAppLocale();
  const editorCopy = t.interview.composer;
  const hasSpeechToText = Boolean(locale && getAccessToken);
  const voice = useVoiceAnswer({ getAccessToken });
  // Recording, a recorded clip or a transcription in progress: the voice
  // controls take the composer's action row.
  const isVoiceBar = hasSpeechToText && isVoiceBarPhase(voice.phase);
  // Typing stays open while recording or reviewing a transcript.
  const isInputDisabled = !canSend || sttBlocked;
  // A transcript (or audio) still waiting for a decision holds Send, so it is
  // never sent or dropped without the candidate choosing.
  const sendBlockedHint = offline
    ? offline.hint
    : sendHold
      ? sendHold
      : !voice.isPending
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
    ? editorCopy.placeholder
    : isFinished
      ? editorCopy.placeholderFinished
      : isStreaming
        ? editorCopy.aiResponding
        : editorCopy.placeholderBlocked;

  // Grow with the content up to the CSS max-height; the rest scrolls.
  // Expanded, CSS stretches the field over the pane instead.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (isExpanded) {
      el.style.height = "";
    } else {
      // Measuring collapses the field for a moment; hold the composer's
      // height meanwhile, or the transcript above grows in that layout and
      // its scroll is clamped (the chat jumps up on every keystroke).
      const holder = el.parentElement;
      const heldMinHeight = holder?.style.minHeight ?? "";
      if (holder) holder.style.minHeight = `${holder.offsetHeight}px`;
      el.style.height = "0px";
      el.style.height = `${el.scrollHeight}px`;
      if (holder) holder.style.minHeight = heldMinHeight;
    }

    const selection = pendingSelectionRef.current;
    if (selection) {
      pendingSelectionRef.current = null;
      el.setSelectionRange(selection[0], selection[1]);
    }
  }, [draft, isExpanded]);

  // Expanding or collapsing resizes the field under the caret: keep the
  // caret's line in view (at the end of the draft, show the end).
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el || document.activeElement !== el) return;
    if (el.selectionEnd === el.value.length) el.scrollTop = el.scrollHeight;
  }, [isExpanded]);

  /**
   * Toggles the full-height editor without the field ever losing focus, so
   * a phone keyboard stays up (no close / reopen while the layout changes).
   * The caret stays where it was; `preventScroll` keeps iOS from panning
   * the page to "reveal" a field that is already on screen.
   */
  function setExpanded(expanded: boolean) {
    const el = textareaRef.current;
    if (el && document.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    onExpandedChange?.(expanded);
  }

  function submit() {
    const content = formatAnswer(draft);
    if (isInputDisabled || offline || sendHold || voice.isPending || !content)
      return;
    lastSelectionRef.current = null;
    onSubmit(content);
    // Back to the transcript to read the interviewer's reply.
    if (isExpanded) onExpandedChange?.(false);
  }

  function syncCaret(el: HTMLTextAreaElement) {
    setCaret({ value: el.value, position: el.selectionStart });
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
      syncCaret(el);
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
    setCaret({ value: expected, position: edit.selectionStart });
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

  /**
   * The </> toggle: inserts a block in prose; inside one, leaves it for a
   * new line of text (on a phone there is no Esc or arrow keys to get out),
   * or removes it when it is still empty. It never nests fences.
   */
  function toggleCodeBlock() {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    applyEdit(
      el,
      toggleCodeFence(el.value, el.selectionStart, el.selectionEnd),
    );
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
      // min-h-0 down to the field: when the pane is short (a phone with the
      // question card, a long draft and the transcript panel), the field
      // shrinks and scrolls instead of the composer sliding under the tab bar.
      // Hooks for the phone-keyboard layout rules in index.css.
      data-chat-composer=""
      data-expanded={isExpanded ? "" : undefined}
      // When the document scrolls (phones in a browser tab) the composer
      // sticks above the tab bar, or above the keyboard while typing
      // (--app-sticky-bottom), on a white band across the pane's gutters.
      className={cn(
        "mt-2 flex min-h-0 flex-col sm:mt-4",
        "doc-scroll:sticky doc-scroll:bottom-(--app-sticky-bottom) doc-scroll:z-10 doc-scroll:-mx-3 doc-scroll:mt-0 doc-scroll:bg-paper-white doc-scroll:px-3 doc-scroll:pt-2 doc-scroll:pb-2 doc-scroll:sm:-mx-4 doc-scroll:sm:px-4",
        isFinished && "max-md:hidden",
        isExpanded && "flex-1",
      )}
    >
      {hasSpeechToText && (
        // Recording, transcribing and "ready to review" are announced here;
        // errors announce themselves (role="alert").
        <p className="sr-only" role="status" data-testid="voice-status">
          {voiceStatus}
        </p>
      )}
      {/* Always mounted so the offline message is announced when it
          appears; slim, so it never pushes the field under the keyboard. */}
      <div role="status" className="shrink-0">
        {offline && (
          <p
            className="mb-1.5 flex items-center gap-2 rounded-xl bg-(--status-neutral-surface) px-3 py-1.5 text-xs leading-5 text-(--status-neutral-foreground)"
            data-testid="offline-banner"
          >
            <WifiOff className="size-3.5 shrink-0" aria-hidden />
            {offline.banner}
          </p>
        )}
      </div>
      {renderToolbar?.({ isVoicePending: hasSpeechToText && voice.isPending })}
      {restoredDraft && (
        <div
          className="mb-1 flex shrink-0 items-center gap-1.5 px-3 text-xs leading-5 text-text-soft"
          data-testid="draft-restored-note"
        >
          <p role="status">{restoredDraft.label}</p>
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={() => {
              restoredDraft.onDiscard();
              // The link goes away: keep focus in the composer (desktop).
              if (!isCoarsePointer) textareaRef.current?.focus();
            }}
            aria-label={restoredDraft.discardLabel}
            data-testid="draft-discard"
            // A 44px tap target around a small text link.
            className="relative cursor-pointer rounded-sm font-medium text-text-base underline underline-offset-2 transition-colors after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] hover:text-ink-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
          >
            {restoredDraft.discard}
          </button>
        </div>
      )}
      <div
        data-composer-card=""
        className={cn(
          "flex min-h-0 flex-col overflow-hidden rounded-3xl border border-border-hairline bg-paper-white shadow-(--shadow-subtle-3) transition-[border-color,box-shadow] has-[form_textarea:focus-visible]:border-jade/60 has-[form_textarea:focus-visible]:ring-3 has-[form_textarea:focus-visible]:ring-jade/15",
          isExpanded && "flex-1",
        )}
      >
        {hasSpeechToText && (
          <InterviewVoiceReview
            voice={voice}
            onUse={insertAcceptedTranscript}
            onClose={focusAfterReview}
            canRecord={canSend && !isStreaming && !sttBlocked}
          />
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className={cn("flex min-h-0 flex-col", isExpanded && "flex-1")}
        >
          <label htmlFor={inputId} className="sr-only">
            {editorCopy.label}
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
              // 16px on phones keeps iOS from zooming in. The card shows the
              // focus state (border + ring) around the whole composer.
              "block min-h-11 w-full resize-none overflow-y-auto bg-transparent px-4 pt-3 pb-1 text-base leading-6 text-ink-black [font-variant-ligatures:none] [tab-size:2] placeholder:text-text-soft focus-visible:outline-none disabled:opacity-50 md:text-sm",
              isExpanded
                ? "min-h-0 flex-1"
                : // --app-height is the area above an open iOS keyboard.
                  "max-h-[calc(var(--app-height,100dvh)*0.4)]",
            )}
          />

          {/* One compact row under the field: tools and the hint on the
              left, mic and Send on the right. While a clip is recorded or
              transcribed, the voice controls take the row. */}
          <div className="flex shrink-0 items-center gap-0.5 px-1.5 pb-1">
            {!isVoiceBar && (
              <>
                <ComposerButton
                  variant={isCaretInBlock ? "active" : "ghost"}
                  onClick={toggleCodeBlock}
                  // Keep the textarea focused (and the phone keyboard up).
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={isInputDisabled}
                  aria-pressed={isCaretInBlock}
                  aria-label={
                    isCaretInBlock
                      ? editorCopy.exitCodeBlock
                      : editorCopy.insertCodeBlock
                  }
                  title={
                    isCaretInBlock
                      ? editorCopy.exitCodeBlock
                      : editorCopy.insertCodeBlock
                  }
                  data-testid="composer-code-block"
                >
                  <CodeXml className="size-4.5" aria-hidden />
                </ComposerButton>
                {canExpand && (
                  <ComposerButton
                    variant={isExpanded ? "active" : "ghost"}
                    onClick={() => setExpanded(!isExpanded)}
                    onMouseDown={(e) => e.preventDefault()}
                    aria-pressed={isExpanded}
                    aria-label={editorCopy.expandEditor}
                    title={
                      isExpanded
                        ? `${editorCopy.collapseEditor} (Esc)`
                        : editorCopy.expandEditor
                    }
                    data-testid="composer-expand"
                  >
                    {isExpanded ? (
                      <Minimize2 className="size-4" aria-hidden />
                    ) : (
                      <Maximize2 className="size-4" aria-hidden />
                    )}
                  </ComposerButton>
                )}
              </>
            )}
            <p
              className={
                // While recording, the voice controls say it themselves; the
                // hint stays for screen readers (and in Send's title).
                isVoiceBar
                  ? "sr-only"
                  : "line-clamp-2 min-w-0 flex-1 px-1.5 text-xs leading-tight text-text-soft"
              }
              // Always a live region so "AI is responding…" is announced; the
              // key hints are aria-hidden (the textarea describes them).
              role="status"
            >
              {isStreaming ? (
                editorCopy.aiResponding
              ) : sendBlockedHint ? (
                <span aria-hidden className="font-medium text-jade-deep">
                  {sendBlockedHint}
                </span>
              ) : isEnterSend ? (
                <span aria-hidden className="pointer-coarse:hidden">
                  {editorCopy.enterToSend}
                </span>
              ) : (
                <span aria-hidden>
                  <span className="pointer-coarse:hidden">
                    {editorCopy.modEnterToSend}
                    {isCaretInCode && ` · ${editorCopy.codeKeys}`}
                  </span>
                  <span
                    className={cn(
                      "pointer-fine:hidden",
                      isCaretInBlock && "font-medium text-jade-deep",
                    )}
                    data-testid={isCaretInBlock ? "code-block-cue" : undefined}
                  >
                    {isCaretInBlock
                      ? editorCopy.codeBlockCue
                      : editorCopy.returnAddsLine}
                  </span>
                </span>
              )}
            </p>
            {hasSpeechToText && (
              <InterviewMicControl
                ref={micButtonRef}
                voice={voice}
                isStartDisabled={!canSend || isStreaming || sttBlocked}
              />
            )}
            <ComposerButton
              type="submit"
              variant="primary"
              // Keep focus in the textarea while tapping Send. Blurring it
              // first brings the phone tab bar back and shifts the composer
              // mid-tap, so the tap could land outside the button.
              onMouseDown={(event) => event.preventDefault()}
              disabled={
                isInputDisabled ||
                Boolean(offline) ||
                Boolean(sendHold) ||
                voice.isPending ||
                !draft.trim()
              }
              aria-label={editorCopy.send}
              title={sendBlockedHint ?? editorCopy.send}
              className="disabled:opacity-100"
              visualClassName="group-disabled:bg-mist-gray group-disabled:text-smoke-gray"
            >
              <ArrowUp className="size-5" strokeWidth={2.25} aria-hidden />
            </ComposerButton>
          </div>
        </form>
      </div>
      <p id={hintId} className="sr-only">
        {isEnterSend ? editorCopy.srEnterSends : editorCopy.srModEnterSends}{" "}
        {editorCopy.srCodeButton}
        {isCaretInCode && ` ${editorCopy.srInCode}`}
        {isCaretInBlock && ` ${editorCopy.codeBlockCueLabel}`}
        {isExpanded && ` ${editorCopy.srExpanded}`}
        {sendBlockedHint && ` ${sendBlockedHint}.`}
      </p>
    </div>
  );
}
