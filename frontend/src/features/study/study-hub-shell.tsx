"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useAppLocale } from "@/features/app-locale/app-locale-provider";
import { AppErrorState } from "@/components/app/app-error-state";
import { ApiError } from "@/lib/api/client";
import { useReviewSession } from "@/lib/query/hooks/use-review-session";
import { cn } from "@/lib/utils";

import { StudyHistorySidebar } from "./study-history-sidebar";
import { StudyHubContent } from "./study-hub-content";
import { StudySessionTranscript } from "./study-session-transcript";

function MainPanelLoading({ label }: { label: string }) {
  return (
    <div
      className="flex flex-1 items-center justify-center gap-2 bg-paper-white p-8"
      role="status"
    >
      <Loader2 className="h-5 w-5 animate-spin text-jade-deep" />
      <span className="text-sm text-text-base">{label}</span>
    </div>
  );
}

export function StudyHubShell() {
  const router = useRouter();
  const { t } = useAppLocale();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");

  // Phones stack the history above the study hub; keep it collapsed until
  // asked for so the backlog stays the first thing on screen. Open, it takes
  // the whole pane instead of squeezing the hub.
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const sessionQuery = useReviewSession(sessionId ?? undefined);
  const session = sessionQuery.data;
  const isNotFound =
    sessionQuery.error instanceof ApiError && sessionQuery.error.status === 404;

  useEffect(() => {
    if (!sessionId || !isNotFound) {
      return;
    }

    toast.error(t.study.sessionNotFound);
    router.replace("/study");
  }, [isNotFound, router, sessionId, t]);

  useEffect(() => {
    if (!session) {
      return;
    }

    if (session.status === "in_progress") {
      router.replace(`/review-session/${session.id}`);
      return;
    }

    if (session.status === "pending_review") {
      router.replace(`/review-session/${session.id}/report`);
    }
  }, [router, session]);

  function handleSelectSession(id: string) {
    setMobileHistoryOpen(false);
    router.push(`/study?sessionId=${id}`);
  }

  function handleBackToHub() {
    router.push("/study");
  }

  const isRedirecting =
    session?.status === "in_progress" || session?.status === "pending_review";

  // The error is rendered here, not inside the transcript: mounting the
  // transcript re-subscribes to the failed query, which resets it to pending
  // and unmounts the transcript again, looping forever.
  const showSessionError =
    Boolean(sessionId) && !isNotFound && !session && sessionQuery.isError;

  const showTranscript =
    Boolean(sessionId) && !isRedirecting && session?.status === "completed";

  const showSessionLoading =
    Boolean(sessionId) &&
    !isNotFound &&
    !showSessionError &&
    !showTranscript &&
    (sessionQuery.isLoading || isRedirecting || !sessionQuery.isFetched);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden lg:flex-row doc-scroll:h-auto doc-scroll:overflow-visible">
      <aside
        className={cn(
          "flex min-h-0 w-full shrink-0 flex-col overflow-hidden border-b border-border-hairline bg-fog-white lg:h-full lg:w-80 lg:border-r lg:border-b-0 doc-scroll:overflow-visible",
          mobileHistoryOpen && "max-lg:flex-1 max-lg:border-b-0",
        )}
      >
        <StudyHistorySidebar
          activeSessionId={showTranscript ? sessionId : null}
          onSelectSession={handleSelectSession}
          mobileOpen={mobileHistoryOpen}
          onMobileOpenChange={setMobileHistoryOpen}
        />
      </aside>

      <section
        className={cn(
          "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-paper-white doc-scroll:overflow-visible",
          mobileHistoryOpen && "max-lg:hidden",
        )}
      >
        {showSessionError ? (
          <AppErrorState
            title={t.study.session.errorTitle}
            error={sessionQuery.error}
            onRetry={() => void sessionQuery.refetch()}
            isRetrying={sessionQuery.isFetching}
            backHref="/study"
            backLabel={t.study.backToStudy}
            headingLevel={1}
            className="m-3 flex-1 sm:m-6"
          />
        ) : showSessionLoading ? (
          <MainPanelLoading
            label={
              isRedirecting ? t.study.session.opening : t.study.session.loading
            }
          />
        ) : showTranscript && sessionId ? (
          <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden px-3 pt-2 pb-2 sm:p-4 doc-scroll:h-auto doc-scroll:overflow-visible">
            <StudySessionTranscript
              sessionId={sessionId}
              onBack={handleBackToHub}
            />
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-6 md:px-10 md:py-8 doc-scroll:overflow-visible">
            <StudyHubContent />
          </div>
        )}
      </section>
    </div>
  );
}
