/**
 * English copy shared across the logged-in app: generic actions and states.
 * Add here only strings that several screens need; screen copy goes in its
 * own namespace.
 */
export const common = {
  language: "Language",
  offlineBanner: "You're offline. Some actions are paused.",
  offlineHint: "Not available offline",
  loading: "Loading…",
  save: "Save",
  saving: "Saving…",
  saveChanges: "Save changes",
  cancel: "Cancel",
  close: "Close",
  confirm: "Confirm",
  delete: "Delete",
  deleting: "Deleting…",
  edit: "Edit",
  remove: "Remove",
  back: "Back",
  next: "Next",
  continue: "Continue",
  done: "Done",
  skip: "Skip",
  retry: "Retry",
  tryAgain: "Try again",
  submit: "Submit",
  upload: "Upload",
  search: "Search",
  viewAll: "View all",
  learnMore: "Learn more",
  yes: "Yes",
  no: "No",
  optional: "Optional",
  required: "Required",
  none: "None",
  comingSoon: "Coming soon",
  /** Tag on the faint sketch an empty area shows before there is data. */
  emptyPreview: "Preview",
  /** AI-generated text being re-fetched in the new UI language. */
  translation: {
    translating: "Translating…",
    announce: "Translating study items",
    done: "Study items translated",
    failedTitle: "Showing the original text",
    failedMessage: "We couldn't translate these items right now.",
  },
  somethingWentWrong: "Something went wrong.",
  /** "3 of 5", e.g. progress through a list. */
  countOf: (current: number, total: number) => `${current} of ${total}`,
};

export type CommonMessages = typeof common;
