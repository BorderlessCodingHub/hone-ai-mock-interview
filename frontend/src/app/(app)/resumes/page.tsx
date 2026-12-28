"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AnimatePresence } from "motion/react";
import {
  Upload,
  FileText,
  CheckCircle,
  XCircle,
  Loader2,
  Trash2,
  Calendar,
  Star,
  Download,
  Eye,
} from "lucide-react";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { useOfflineLock } from "@/lib/use-offline-lock";
import { formatDate, formatNumber } from "@/features/app-locale/lib/format";
import { AppShell } from "@/features/dashboard/app-shell";
import { useConfirmDialog } from "@/components/providers/confirm-dialog-provider";
import { useAuth } from "@/features/auth/session-provider";
import { downloadResumeFile } from "@/features/resumes/download-resume-file";
import {
  ResumeProcessingPanel,
  type ResumeProcessingPhase,
} from "@/features/resumes/resume-processing-panel";
import { PdfFirstPageThumbnail } from "@/features/resumes/pdf-preview/pdf-first-page-thumbnail";
import {
  ResumePdfViewer,
  type PdfPreviewSource,
} from "@/features/resumes/pdf-preview/resume-pdf-viewer";
import { trackEvent } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { getResumeFile, uploadResume } from "@/lib/api/resumes";
import { isAllowedResumeFile } from "@/lib/resumes/is-allowed-resume-file";
import { isPdfResumeName } from "@/lib/resumes/is-pdf-resume";
import { getResumeFailureMessage } from "@/lib/resumes/resume-failure-message";
import { useDeleteResume } from "@/lib/query/hooks/use-delete-resume";
import { useResumes } from "@/lib/query/hooks/use-resumes";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import {
  getStoredResumeId,
  setStoredResumeId,
} from "@/features/auth/session-storage";
import { AppCard } from "@/components/app/app-card";
import {
  AppEmptyState,
  appEmptyStateActionClass,
} from "@/components/app/app-empty-state";
import {
  EmptyStatePreview,
  GhostRows,
} from "@/components/app/empty-state-preview";
import { AppPageHeader } from "@/components/app/app-page-header";
import {
  AppErrorState,
  getErrorMessage,
} from "@/components/app/app-error-state";

type UploadState = "idle" | "uploading";

type OpenPreview = {
  /** Remounts the viewer for each opening. */
  key: number;
  source: PdfPreviewSource;
  /** The uploaded resume shown, for the viewer's download action. */
  resume?: { id: string; name: string };
};

/** A picked file as a preview source (kept in state: a stable `load`). */
function localPdfSource(file: File): PdfPreviewSource | null {
  if (!isPdfResumeName(file.name)) return null;
  return { name: file.name, load: () => Promise.resolve(file) };
}

/** How long the "ready" confirmation stays before the upload form returns. */
const READY_CONFIRMATION_MS = 2500;

export default function ResumesPage() {
  const { getAccessToken } = useAuth();
  const { t, locale } = useAppLocale();
  const { offline, hint: offlineHint } = useOfflineLock();
  const copy = t.resumes;
  const queryClient = useQueryClient();
  const confirmDialog = useConfirmDialog();
  const deleteResumeMutation = useDeleteResume();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileSource, setFileSource] = useState<PdfPreviewSource | null>(null);
  const [preview, setPreview] = useState<OpenPreview | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [trackedUpload, setTrackedUpload] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [activeResumeId, setActiveResumeId] = useState<string | null>(() =>
    getStoredResumeId(),
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const downloadingIdRef = useRef<string | null>(null);

  const { data, isLoading, error, refetch, isFetching } = useResumes();
  const resumes = data?.resumes ?? [];
  const deletingId = deleteResumeMutation.isPending
    ? (deleteResumeMutation.variables ?? null)
    : null;

  const trackedStatus = trackedUpload
    ? (resumes.find((r) => r.id === trackedUpload.id)?.status ?? "processing")
    : null;

  useEffect(() => {
    if (trackedStatus !== "ready") return;
    const timer = setTimeout(
      () => setTrackedUpload(null),
      READY_CONFIRMATION_MS,
    );
    return () => clearTimeout(timer);
  }, [trackedStatus]);

  let panel: { name: string; phase: ResumeProcessingPhase } | null = null;
  if (uploadState === "uploading" && uploadingName) {
    panel = { name: uploadingName, phase: "uploading" };
  } else if (trackedUpload && trackedStatus !== "failed") {
    panel = {
      name: trackedUpload.name,
      phase: trackedStatus === "ready" ? "ready" : "processing",
    };
  }

  // Automatically make the first ready resume active if none is set
  const readyResumes = resumes.filter((r) => r.status === "ready");
  if (!activeResumeId && readyResumes.length > 0) {
    const firstReadyId = readyResumes[0].id;
    setStoredResumeId(firstReadyId);
    setActiveResumeId(firstReadyId);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    if (!isAllowedResumeFile(file)) {
      setUploadError(copy.upload.invalidType);
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      toast.error(t.errors.sessionExpired);
      return;
    }

    setUploadError(null);
    setUploadingName(file.name);
    setUploadState("uploading");

    try {
      const preview = await uploadResume(file, token);
      setTrackedUpload({ id: preview.id, name: preview.name });
      trackEvent({
        name: "resume_uploaded",
        properties: {
          file_type: file.name.split(".").pop()?.toLowerCase() ?? "unknown",
        },
      });

      // Invalidate query to trigger refresh
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumes });

      setFile(null);
      setFileSource(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      // If no active resume is set, set this one
      if (!activeResumeId) {
        setStoredResumeId(preview.id);
        setActiveResumeId(preview.id);
      }
    } catch (err) {
      const message = getErrorMessage(err, copy.upload.failed, locale);
      setUploadError(message);
      toast.error(message);
    } finally {
      setUploadState("idle");
      setUploadingName(null);
    }
  }

  async function handleDelete(id: string) {
    if (deleteResumeMutation.isPending) return;
    const confirmed = await confirmDialog({
      title: copy.confirmDelete.title,
      description: copy.confirmDelete.description,
      confirmLabel: t.common.delete,
      cancelLabel: t.common.cancel,
    });
    if (!confirmed) return;

    const wasActive = activeResumeId === id;
    if (wasActive) {
      setStoredResumeId("");
      setActiveResumeId(null);
    }

    deleteResumeMutation.mutate(id, {
      onError: () => {
        if (wasActive) {
          setStoredResumeId(id);
          setActiveResumeId(id);
        }
      },
    });
  }

  function handleSetActive(id: string) {
    setStoredResumeId(id);
    setActiveResumeId(id);
    toast.success(copy.activeUpdated);
  }

  async function handleDownload(resume: { id: string; name: string }) {
    if (downloadingIdRef.current) return;

    downloadingIdRef.current = resume.id;
    setDownloadingId(resume.id);
    try {
      await downloadResumeFile({
        id: resume.id,
        name: resume.name,
        getToken: getAccessToken,
        fetchBlob: getResumeFile,
        messages: {
          notAuthenticated: t.errors.sessionExpired,
          downloadFailed: copy.downloadFailed,
        },
        locale,
      });
    } finally {
      downloadingIdRef.current = null;
      setDownloadingId(null);
    }
  }

  function openPreview(
    source: PdfPreviewSource,
    resume?: OpenPreview["resume"],
  ) {
    setPreview((current) => ({
      key: (current?.key ?? 0) + 1,
      source,
      resume,
    }));
  }

  function openUploadedPreview(resume: { id: string; name: string }) {
    openPreview(
      {
        name: resume.name,
        load: async () => {
          const token = await getAccessToken();
          if (!token) throw new ApiError(t.errors.sessionExpired, 401);
          return getResumeFile(resume.id, token);
        },
      },
      { id: resume.id, name: resume.name },
    );
  }

  const previewResume = preview?.resume;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-5 sm:space-y-8">
        <AppPageHeader title={copy.title} description={copy.description} />

        {/* Upload Form */}
        <AppCard variant="mist" className="p-4 sm:p-6">
          <h2 className="mb-4 text-base font-semibold text-ink-black">
            {copy.upload.title}
          </h2>
          <form onSubmit={handleUpload} className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.tex,application/pdf"
              className="hidden"
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                if (selected && !isAllowedResumeFile(selected)) {
                  setFile(null);
                  setFileSource(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                  setUploadError(copy.upload.invalidType);
                  return;
                }
                setFile(selected);
                setFileSource(selected ? localPdfSource(selected) : null);
                setUploadError(null);
              }}
            />

            {panel ? (
              <ResumeProcessingPanel
                fileName={panel.name}
                phase={panel.phase}
              />
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={offline}
                  title={offlineHint}
                  className={cn(
                    "flex w-full cursor-pointer flex-col items-center gap-3 rounded-2xl border border-dashed border-smoke-gray bg-paper-white p-6 transition-colors sm:p-8 hover:border-jade focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
                    file && "border-jade bg-jade-pale",
                  )}
                >
                  {file ? (
                    <>
                      {fileSource ? (
                        <PdfFirstPageThumbnail
                          load={fileSource.load}
                          width={56}
                          fallback={
                            <FileText className="h-10 w-10 text-jade-deep" />
                          }
                        />
                      ) : (
                        <FileText className="h-10 w-10 text-jade-deep" />
                      )}
                      <span className="text-sm font-medium text-ink-black">
                        {file.name}
                      </span>
                      <span className="text-xs text-text-base">
                        {formatNumber(locale, file.size / 1024 / 1024, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        MB
                      </span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-10 w-10 text-text-base" />
                      <span className="text-sm font-medium text-ink-black">
                        {copy.upload.selectPrompt}
                      </span>
                      <span className="text-xs text-text-base">
                        {copy.upload.supportedFormats}
                      </span>
                    </>
                  )}
                </button>

                {file && fileSource && (
                  <button
                    type="button"
                    onClick={() => openPreview(fileSource)}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl border border-border-hairline bg-paper-white px-4 py-2.5 text-left transition-colors hover:border-jade focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                  >
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-jade-pale text-jade-deep"
                      aria-hidden
                    >
                      <Eye className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink-black">
                        {copy.preview.selectedAction}
                      </span>
                      <span className="block text-xs text-text-base">
                        {copy.preview.selectedHint}
                      </span>
                    </span>
                  </button>
                )}

                {file && !fileSource && (
                  <p className="text-center text-xs text-text-base">
                    {copy.preview.pdfOnly}
                  </p>
                )}

                {uploadError && (
                  <p
                    className="text-sm font-medium text-(--status-critical-foreground)"
                    role="alert"
                    aria-live="assertive"
                  >
                    {uploadError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!file || uploadState === "uploading" || offline}
                  title={offlineHint}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-jade-deep px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-black disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                >
                  {uploadState === "uploading" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {uploadState === "uploading"
                    ? copy.upload.uploading
                    : copy.upload.submit}
                </button>
              </>
            )}
          </form>
        </AppCard>

        {/* Resumes List */}
        <AppCard className="space-y-4 p-4 sm:p-6">
          <h2 className="text-base font-semibold text-ink-black">
            {copy.list.title}
          </h2>

          {isLoading && (
            <div
              className="flex items-center justify-center gap-2 py-8 text-sm text-text-base"
              role="status"
            >
              <Loader2 className="h-5 w-5 animate-spin" />
              {copy.list.loading}
            </div>
          )}

          {error && (
            <AppErrorState
              variant="inline"
              title={copy.list.errorTitle}
              error={error}
              fallbackMessage={copy.list.errorFallback}
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
          )}

          {!isLoading && !error && resumes.length === 0 && (
            <AppEmptyState
              icon={<FileText className="h-6 w-6" />}
              headingLevel={3}
              title={copy.list.emptyTitle}
              description={copy.list.emptyDescription}
              preview={
                <EmptyStatePreview label={t.common.emptyPreview}>
                  <GhostRows rows={2} />
                </EmptyStatePreview>
              }
              action={
                // Opens the same file picker as the upload card above.
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={offline || Boolean(panel)}
                  title={offlineHint}
                  className={appEmptyStateActionClass}
                >
                  {copy.list.emptyAction}
                </button>
              }
            />
          )}

          {!isLoading && !error && resumes.length > 0 && (
            <ul className="divide-y divide-border-hairline overflow-hidden rounded-2xl border border-border-hairline">
              {resumes.map((resume) => {
                const isActive = activeResumeId === resume.id;
                const isReady = resume.status === "ready";
                const isFailed = resume.status === "failed";
                const isProcessing = resume.status === "processing";

                return (
                  <li
                    key={resume.id}
                    className={cn(
                      "flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 transition-colors",
                      isActive ? "bg-jade-pale" : "hover:bg-mist-gray",
                    )}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <FileText
                        className={cn(
                          "mt-0.5 h-8 w-8 shrink-0",
                          isActive ? "text-jade-deep" : "text-text-base",
                        )}
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-ink-black">
                          {resume.name}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-base">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDate(locale, resume.createdAt)}
                          </span>
                          <span>•</span>
                          {/* Status Badge */}
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium text-[10px] uppercase tracking-wider",
                              isReady && "bg-jade-pale text-jade-deep",
                              isFailed &&
                                "bg-(--status-critical-surface) text-text-base",
                              isProcessing &&
                                "bg-(--status-neutral-surface) text-(--status-neutral-foreground)",
                            )}
                          >
                            {isProcessing && (
                              <Loader2 className="h-2.5 w-2.5 animate-spin" />
                            )}
                            {isReady && <CheckCircle className="h-2.5 w-2.5" />}
                            {isFailed && <XCircle className="h-2.5 w-2.5" />}
                            {copy.status[resume.status]}
                          </span>
                          {isFailed && (
                            <span className="text-(--status-critical-foreground)">
                              {getResumeFailureMessage(
                                resume.failureReason,
                                locale,
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {isReady && (
                        <button
                          type="button"
                          onClick={() => handleSetActive(resume.id)}
                          className={cn(
                            "flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2",
                            isActive
                              ? "border-transparent bg-jade-deep text-white"
                              : "border-border-hairline text-ink-black hover:bg-mist-gray",
                          )}
                        >
                          {/* An invisible star pushed "Set Active" off-centre,
                              so it only renders on the active resume. */}
                          {isActive && (
                            <Star className="h-3.5 w-3.5 fill-current text-yellow-300" />
                          )}
                          {isActive ? copy.active : copy.setActive}
                        </button>
                      )}

                      {isPdfResumeName(resume.name) && (
                        <button
                          type="button"
                          disabled={offline}
                          onClick={() => openUploadedPreview(resume)}
                          className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-black transition-colors hover:bg-mist-gray disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                          aria-label={copy.previewLabel(resume.name)}
                          title={offlineHint ?? copy.previewTitle}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={downloadingId === resume.id}
                        onClick={() => void handleDownload(resume)}
                        className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-black transition-colors hover:bg-mist-gray disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jade focus-visible:ring-offset-2"
                        aria-label={copy.downloadLabel(resume.name)}
                        title={copy.downloadTitle}
                      >
                        {downloadingId === resume.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={deletingId === resume.id || offline}
                        onClick={() => handleDelete(resume.id)}
                        className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                        aria-label={copy.deleteLabel(resume.name)}
                        title={offlineHint ?? copy.deleteTitle}
                      >
                        {deletingId === resume.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </AppCard>
      </div>

      <AnimatePresence>
        {preview && (
          <ResumePdfViewer
            key={preview.key}
            source={preview.source}
            onClose={() => setPreview(null)}
            onDownload={
              previewResume
                ? () => void handleDownload(previewResume)
                : undefined
            }
            downloading={!!previewResume && downloadingId === previewResume.id}
          />
        )}
      </AnimatePresence>
    </AppShell>
  );
}
