import { toast } from "sonner";

import type { AppLocale } from "@/features/app-locale/app-locale";
import { getErrorMessage } from "@/lib/api/error-copy";

export type DownloadResumeFileParams = {
  id: string;
  name: string;
  getToken: () => Promise<string | null>;
  fetchBlob: (id: string, token: string) => Promise<Blob>;
  /** Toast copy in the app language; English when omitted. */
  messages?: { notAuthenticated: string; downloadFailed: string };
  locale?: AppLocale;
};

const DEFAULT_MESSAGES = {
  notAuthenticated: "Your session has expired. Sign in again to continue.",
  downloadFailed: "Failed to download resume",
};

function triggerDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function downloadResumeFile({
  id,
  name,
  getToken,
  fetchBlob,
  messages = DEFAULT_MESSAGES,
  locale,
}: DownloadResumeFileParams): Promise<void> {
  try {
    const token = await getToken();
    if (!token) {
      toast.error(messages.notAuthenticated);
      return;
    }

    const blob = await fetchBlob(id, token);
    triggerDownload(blob, name);
  } catch (err) {
    toast.error(getErrorMessage(err, messages.downloadFailed, locale));
  }
}
