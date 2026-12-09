"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/session-provider";
import { getStoredSession } from "@/features/auth/session-storage";

import {
  buildDraftKey,
  createDraftController,
  getBrowserDraftStorage,
  type DraftScope,
  type StoredDraft,
  type StoredDraftResolution,
} from "./lib/draft-storage";

type UsePersistedDraftOptions = {
  scope: DraftScope;
  sessionId: string;
  /** The composer's text; every change is saved (debounced). */
  draft: string;
  setDraft: (value: string) => void;
};

/**
 * Keeps a chat's unsent answer in localStorage (see draft-storage): saved
 * ~300 ms after typing stops, and right away when the page is hidden or
 * unloaded (iOS may discard a background tab without another event).
 *
 * The chat calls `restore` once its data is loaded; nothing is saved
 * before that, so the empty composer on mount cannot wipe a saved draft.
 */
export function usePersistedDraft({
  scope,
  sessionId,
  draft,
  setDraft,
}: UsePersistedDraftOptions) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const controller = useMemo(
    () =>
      userId
        ? createDraftController({
            storage: getBrowserDraftStorage(),
            key: buildDraftKey({ scope, userId, sessionId }),
          })
        : null,
    [scope, userId, sessionId],
  );
  // The text put back by `restore`, while the composer still holds it.
  const [restoredText, setRestoredText] = useState<string | null>(null);
  const draftRef = useRef(draft);

  useEffect(() => {
    draftRef.current = draft;
    controller?.change(draft);
  }, [controller, draft]);

  useEffect(() => {
    if (!controller) return;
    // Not after logout: the drafts were just cleared for privacy.
    const flush = () => {
      if (getStoredSession()?.user.id === userId) controller.flush();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    // "Your draft is saved" shows when the connection drops: make it so.
    window.addEventListener("offline", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("offline", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, [controller, userId]);

  /**
   * Puts the saved draft back in the composer, once. `resolve` decides
   * about a draft that was being sent when the page went away.
   */
  const restore = useCallback(
    (resolve?: (draft: StoredDraft) => StoredDraftResolution) => {
      if (!controller) return;
      // Something typed already wins; the saved copy is then replaced.
      if (draftRef.current.trim()) {
        controller.hydrate(() => "keep");
        controller.change(draftRef.current);
        return;
      }
      const text = controller.hydrate(resolve);
      if (text === null) return;
      setRestoredText(text);
      setDraft(text);
    },
    [controller, setDraft],
  );

  /** The answer was sent as `turnId`: keep it until the server confirms. */
  const markSending = useCallback(
    (text: string, turnId: string) => {
      setRestoredText(null);
      controller?.markSending(text, turnId);
    },
    [controller],
  );

  /** The send was refused and the text goes back into the composer. */
  const release = useCallback(() => controller?.release(), [controller]);

  /** The server confirmed `turnId`: its draft is no longer needed. */
  const confirm = useCallback(
    (turnId: string) => controller?.confirm(turnId),
    [controller],
  );

  /** Drops the saved draft (the composer is left alone). */
  const clear = useCallback(() => {
    setRestoredText(null);
    controller?.discard();
  }, [controller]);

  /** "Discard" on the restored note: empties the composer too. */
  const discard = useCallback(() => {
    clear();
    setDraft("");
  }, [clear, setDraft]);

  const getSendingTurnId = useCallback(
    () => controller?.sendingTurnId ?? null,
    [controller],
  );

  return {
    restore,
    markSending,
    release,
    confirm,
    clear,
    discard,
    getSendingTurnId,
    /** Show "Draft restored" while the composer still holds that text. */
    isRestored: restoredText !== null && restoredText === draft,
  };
}

export type PersistedDraft = ReturnType<typeof usePersistedDraft>;
