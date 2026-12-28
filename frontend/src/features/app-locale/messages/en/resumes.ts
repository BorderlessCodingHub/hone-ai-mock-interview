/** English copy for the `resumes` namespace. See ../../README.md. */
export const resumes = {
  title: "My resumes",
  description:
    "Upload, manage, and select your active resumes for AI mock interviews.",
  upload: {
    title: "Upload New Resume",
    selectPrompt: "Click to select a resume",
    supportedFormats: "PDF and LaTeX (.tex) files are supported",
    invalidType: "Only PDF and TeX files are allowed",
    submit: "Upload resume",
    uploading: "Uploading & Enqueuing…",
    failed: "Upload failed",
  },
  list: {
    title: "Saved Resumes",
    loading: "Loading resumes…",
    errorTitle: "Your resumes didn't load",
    errorFallback: "Failed to load resumes",
    emptyTitle: "Your resumes show up here",
    emptyDescription:
      "Upload your resume to start practicing: every interview is built from it.",
    emptyAction: "Choose a file",
  },
  /** Display labels for the resume status values sent by the API. */
  status: {
    ready: "Ready",
    processing: "Processing",
    failed: "Failed",
  },
  active: "Active",
  setActive: "Set Active",
  activeUpdated: "Active resume updated!",
  downloadLabel: (name: string) => `Download ${name}`,
  downloadTitle: "Download resume",
  downloadFailed: "Failed to download resume",
  deleteLabel: (name: string) => `Delete ${name}`,
  deleteTitle: "Delete resume",
  confirmDelete: {
    title: "Delete this resume?",
    description:
      "This resume file will be permanently deleted. Interview sessions and study data are kept.",
  },
  deleted: "Resume deleted successfully",
  deleteFailed: "Failed to delete resume",
  previewLabel: (name: string) => `Preview ${name}`,
  previewTitle: "Preview resume",
  /** The PDF viewer and the preview before upload. */
  preview: {
    dialogLabel: (name: string) => `Preview of ${name}`,
    close: "Close preview",
    download: "Download PDF",
    loading: "Opening PDF…",
    errorTitle: "This PDF didn't open",
    errorFallback: "We couldn't display this file. Try again.",
    pageCount: (count: number) => (count === 1 ? "1 page" : `${count} pages`),
    pageIndicator: (page: number, total: number) => `Page ${page} of ${total}`,
    pageLabel: (page: number) => `Page ${page}`,
    zoomIn: "Zoom in",
    zoomFit: "Fit to width",
    selectedAction: "Preview PDF",
    selectedHint: "Check the file before uploading",
    pdfOnly: "Preview is available for PDF files only",
  },
  processing: {
    steps: {
      upload: "Uploading your file",
      experience: "Reading your experience",
      skills: "Collecting your skills and projects",
      profile: "Building your interview profile",
    },
    analyzing: "Analyzing your resume",
    ready: "Your resume is ready!",
    readyHint: "You can start a practice interview with it now.",
    waitHint: "This takes just a few seconds.",
  },
  /** Why processing failed, by the API's `failureReason`. */
  failure: {
    quota_exceeded: "Monthly usage limit reached — resets next month.",
    storage_failed: "Couldn't store the file — please upload it again.",
    queue_unavailable:
      "Processing is temporarily unavailable — please upload it again.",
    unreadable_file: "Couldn't read this resume — try another format.",
    extraction_failed: "Couldn't analyze this resume — please try again.",
    unknown: "Something went wrong — please upload it again.",
  },
};

export type ResumesMessages = typeof resumes;
