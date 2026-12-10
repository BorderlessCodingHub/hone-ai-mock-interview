/**
 * English copy for the `errors` namespace: user-facing error messages and
 * the shared error state (components/app/app-error-state). See ../../README.md.
 */
export const errors = {
  server: "Something went wrong on our side. Please try again in a moment.",
  unavailable: "Hone is temporarily unavailable. Please try again in a moment.",
  timeout: "Hone took too long to answer. Please try again in a moment.",
  network: "We couldn't reach Hone. Check your connection and try again.",
  interrupted:
    "The connection dropped before the reply finished. Check your connection and try again.",
  turnInProgress:
    "Your previous answer is still being processed. Its reply will appear here in a moment.",
  /** No access token, or the API answered 401. */
  sessionExpired: "Your session has expired. Sign in again to continue.",
  /** A background refetch failed while stale data is on screen. */
  refreshFailed: "Couldn't refresh the latest data.",
  /** Default message when an error carries no user-facing text. */
  fallback: "Please try again.",
  retrying: "Trying again…",
  goBack: "Go back",
};

export type ErrorsMessages = typeof errors;
