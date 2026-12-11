/**
 * English copy for the `interview` namespace (the interview room). See
 * ../../README.md. This is UI copy: it follows the app language, not the
 * interview language. What is sent to the AI (the "ready" message) stays in
 * features/interview/interview-ready-message.ts, tied to the interview locale.
 */
export const interview = {
  chat: {
    title: "Mock interview",
    loading: "Loading chat…",
    notFound: "Interview session not found",
    loadFailed: "We couldn't load this interview",
    loadFailedMessage: "Please try again.",
    backToDashboard: "Back to dashboard",
    /** "Turn 3 / 10" */
    turnProgress: (turn: number, total: number) => `Turn ${turn} / ${total}`,
    finished: "Finished",
    viewSwitchLabel: "Interview view",
    viewChat: "Chat",
    viewReview: "Review",
    openReview: "View review",
    /** Above the start button of a new interview. */
    welcome: "When you're ready, click to start the interview.",
    loadOlder: "Load older messages",
    interviewerTyping: "Interviewer typing…",
    finishedToast: "Interview finished. Review your feedback below.",
    notAuthenticated: "Not authenticated",
    streamFailed: "Stream failed",
    retryFailed: "Failed to retry",
    turnInProgress:
      "Your previous answer is still being processed. Its reply will appear here in a moment.",
  },
  currentQuestion: {
    title: "Current question",
    showMore: "Show more",
    showLess: "Show less",
  },
  actions: {
    groupLabel: "Question actions",
    repeat: "Repeat",
    repeatLabel: "Ask the interviewer to repeat the question",
    skip: "Skip",
    skipLabel: "Skip this question",
    end: "End interview",
    endLabel: "End the interview now",
    working: "Working…",
    endTitle: "End the interview now?",
    endDescription: "You'll get feedback on what you answered so far.",
    endDraftNote: "Your unsent answer won't be included.",
    endConfirm: "End interview",
    skipTitle: "Skip this question?",
    skipDescription: "Your unsent answer will be discarded.",
    skipConfirm: "Skip question",
    cancel: "Cancel",
    keepAnswering: "Keep answering",
    chipRepeat: "You asked to repeat the question",
    chipSkip: "You skipped this question",
    chipEnd: "You ended the interview early",
    endedEarly: "Ended early",
    endedToast: "Interview ended. Review your feedback below.",
    endedBanner: "Interview ended early",
    /** "Ended early · 3 of 8 questions" */
    endedEarlyStatus: (reached: number, total: number) =>
      `Ended early · ${reached} of ${total} ${total === 1 ? "question" : "questions"}`,
    skippedCount: (count: number) =>
      `${count} ${count === 1 ? "question" : "questions"} skipped`,
  },
  /** The text box, its hints and the Send button. */
  composer: {
    label: "Interview response",
    placeholder: "Type your answer…",
    placeholderFinished: "Interview finished",
    placeholderBlocked: "Cannot send right now",
    aiResponding: "AI is responding…",
    send: "Send",
    enterToSend: "Enter to send · Shift+Enter for a new line",
    modEnterToSend: "Ctrl/⌘+Enter to send",
    codeKeys: "Tab indents · Esc then Tab to leave",
    returnAddsLine: "Return adds a line",
    srEnterSends: "Enter sends. Shift+Enter adds a new line.",
    srModEnterSends:
      "Enter adds a new line. Press Control or Command plus Enter to send.",
    srCodeButton: "The code button inserts a code block.",
    srInCode:
      "Inside a code block, Tab indents and Shift+Tab outdents. To leave the field with the keyboard, press Escape, then Tab.",
    srExpanded: "The editor is expanded; press Escape to collapse it.",
    insertCodeBlock: "Insert code block",
    exitCodeBlock: "Exit code block",
    /** Touch hint while the caret is in a code block. */
    codeBlockCue: "Code block · tap </> to exit",
    /** Screen-reader hint while the caret is in a code block. */
    codeBlockCueLabel:
      "You are in a code block. The code button leaves it and continues on a new line of text.",
    expandEditor: "Expand editor",
    collapseEditor: "Collapse editor",
  },
  /** Notes around the composer: a restored draft, no connection. */
  composerStatus: {
    draftRestored: "Draft restored",
    discard: "Discard",
    discardLabel: "Discard the restored draft",
    offlineBanner: "You're offline. Your draft is saved.",
    offlineHint: "Offline · you can send once you're back",
    connectionLost: "Connection lost",
    connectionLostDetail: "The reply didn't arrive. Your answer is safe.",
    resume: "Resume",
    resumeLabel: "Resume: ask for the interviewer's reply again",
    /** Send held while a lost reply waits for Resume. */
    resumeToSendHint: "Tap Resume to continue · you can keep typing",
  },
  /** Voice answers: recording, transcription and the transcript review. */
  voice: {
    record: "Record a voice answer",
    stop: "Stop recording",
    transcribe: "Transcribe",
    discard: "Discard",
    tooShort: "Recording is too short. Please try again.",
    permissionDenied: "Microphone permission was denied.",
    transcribing: "Transcribing…",
    genericError: "We couldn't transcribe your recording. Please try again.",
    rateLimited: "Too many transcription requests. Please try again later.",
    unsupported: "Your browser doesn't support audio recording.",
    cancel: "Cancel",
    cancelTranscription: "Cancel transcription",
    timeout: "Transcription timed out. Please try again.",
    noSpeechDetected: "No speech detected in the recording. Please try again.",
    recording: "Recording…",
    recorded: "Recording ready. Transcribe it or discard it.",
    reviewTitle: "Voice transcript",
    reviewHint: "Not in your answer yet",
    reviewReady:
      "Transcript ready to review. Use it, edit it, re-record or discard it.",
    use: "Use",
    useLabel: "Add transcript to your answer",
    edit: "Edit",
    editLabel: "Edit transcript",
    reRecord: "Re-record",
    retry: "Retry",
    dismiss: "Dismiss",
    errorTitle: "Transcription failed",
    sendAfterRecording: "Finish your voice answer to send",
    sendAfterReview: "Use or discard the transcript to send",
    sendAfterError: "Retry or dismiss the recording to send",
  },
  completion: {
    title: "Interview completed",
    jumpToReview: "Jump to review",
    hint: "Closing feedback is below. Study topics appear in Review when ready.",
  },
  /** "Was this interview helpful?" after a finished interview. */
  rating: {
    question: "Was this interview helpful?",
    rated: (helpful: boolean) =>
      `Thanks for your feedback! You rated this interview ${helpful ? "helpful" : "not helpful"}.`,
    rateInterview: "Rate this interview",
    cancelEditLabel: "Cancel editing feedback",
    notNow: "Not now",
    helpful: "Helpful",
    notHelpful: "Not helpful",
    commentLabel: "Optional comment",
    commentPlaceholder: "Optional comment…",
    update: "Update feedback",
    submit: "Submit feedback",
    submitFailed: "Failed to submit feedback",
  },
  reviewPanel: {
    title: "Interview review",
    description: "Closing feedback and topics to study from this session.",
    fullBacklog: "Full backlog",
    generalFeedback: "General feedback",
    topicsTitle: "Topics to review",
    preparing:
      "Your study items are being generated. They’ll be ready in a moment.",
    generationFailedTitle: "Your study topics weren't generated",
    generationFailedMessage:
      "Something went wrong while preparing them. Try again in a moment.",
    loadingTopics: "Loading topics…",
    topicsLoadFailedTitle: "Topics didn't load",
    topicsLoadFailedMessage: "Failed to load topics",
  },
  /** /interview/[id] forwards to /practice?sessionId=… */
  redirecting: "Redirecting to Practice…",
};

export type InterviewMessages = typeof interview;
