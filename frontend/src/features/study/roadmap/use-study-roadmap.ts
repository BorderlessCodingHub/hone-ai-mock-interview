"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/session-provider";
import { trackEvent } from "@/lib/analytics";
import { reviewItemsApi } from "@/lib/api/review-items";
import { queryKeys } from "@/lib/query/keys";
import { setReviewItemRoadmap } from "@/lib/query/optimistic-review-items";
import type { StudyRoadmap } from "@/types/review-items";

import {
  fromServerRoadmap,
  isRoadmapPending,
  loadRoadmapState,
  resolveInitialRoadmap,
  saveRoadmapState,
  savedArgumentFields,
  savedNoteEvents,
  setRoadmapPending,
  emptyRoadmapState,
  type InitialRoadmap,
  type RoadmapState,
} from "./roadmap-state";
import {
  createRoadmapSaver,
  type RoadmapSaveStatus,
  type RoadmapSaver,
} from "./roadmap-sync";

/** The saved roadmap of one item, read once per visit. */
export function useStudyRoadmapQuery(itemId: string) {
  const { fetchWithAuth, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.studyRoadmap(itemId),
    queryFn: () =>
      fetchWithAuth((token) => reviewItemsApi.getRoadmap(token, itemId)),
    enabled: isAuthenticated,
    // Read once when the page opens; refetching would race the user's typing.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
  });
}

/**
 * The topic's latest practice and whether its flashcards were reviewed.
 * Refetched on each visit, so coming back from a practice shows it.
 */
export function useTopicLoopQuery(itemId: string) {
  const { fetchWithAuth, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.topicLoop(itemId),
    queryFn: () =>
      fetchWithAuth((token) => reviewItemsApi.getTopicLoop(token, itemId)),
    enabled: isAuthenticated,
    staleTime: 0,
    retry: 1,
  });
}

/**
 * Where the page starts from: the server copy, or the local one when it
 * has unsent edits, has never been uploaded, or the server is unreachable.
 */
export function initialRoadmapFor(
  itemId: string,
  server: StudyRoadmap | null | undefined,
): InitialRoadmap & { serverState: RoadmapState | null } {
  const serverState = server === undefined ? null : fromServerRoadmap(server);
  return {
    ...resolveInitialRoadmap({
      server: server === undefined ? undefined : serverState,
      local: loadRoadmapState(itemId),
      localPending: isRoadmapPending(itemId),
    }),
    serverState,
  };
}

/**
 * The roadmap being edited: kept in memory, copied to this device on every
 * change and saved to the account once typing pauses (debounced).
 */
export function useStudyRoadmapSync(
  itemId: string,
  initial: InitialRoadmap & { serverState: RoadmapState | null },
) {
  const queryClient = useQueryClient();
  const { fetchWithAuth } = useAuth();
  const [state, setState] = useState(initial.state);
  const [status, setStatus] = useState<RoadmapSaveStatus>({ kind: "idle" });
  const [localSaveFailed, setLocalSaveFailed] = useState(false);
  const fetchRef = useRef(fetchWithAuth);
  fetchRef.current = fetchWithAuth;
  // What the server has, to tell which notes a save wrote (analytics).
  const confirmedRef = useRef<RoadmapState>(
    initial.serverState ?? emptyRoadmapState(),
  );
  const saverRef = useRef<RoadmapSaver | null>(null);

  if (saverRef.current === null) {
    saverRef.current = createRoadmapSaver({
      save: async (next) => {
        const response = await fetchRef.current((token) =>
          reviewItemsApi.putRoadmap(token, itemId, next),
        );
        if (response.roadmap) {
          queryClient.setQueryData(queryKeys.studyRoadmap(itemId), response);
          setReviewItemRoadmap(queryClient, itemId, response.roadmap);
        }
      },
      onSaved: (saved) => {
        for (const properties of savedNoteEvents(confirmedRef.current, saved)) {
          trackEvent({ name: "study_note_saved", properties });
        }
        const argumentFields = savedArgumentFields(confirmedRef.current, saved);
        if (argumentFields !== null) {
          trackEvent({
            name: "argument_saved",
            properties: { fields_filled: argumentFields },
          });
        }
        confirmedRef.current = saved;
      },
      onStatus: (next) => {
        setStatus(next);
        if (next.kind === "saved") setRoadmapPending(itemId, false);
      },
    });
  }

  useEffect(() => {
    const saver = saverRef.current!;
    if (initial.upload) {
      setRoadmapPending(itemId, true);
      void saver.flush(initial.state);
    }
    // Leaving the page sends what is still waiting for the pause.
    const flushOnHide = () => {
      if (document.visibilityState === "hidden") void saver.flush();
    };
    document.addEventListener("visibilitychange", flushOnHide);
    return () => {
      document.removeEventListener("visibilitychange", flushOnHide);
      void saver.flush();
      saver.dispose();
    };
    // Runs once per mounted roadmap (the component is keyed by item).
  }, []);

  function update(next: RoadmapState) {
    setState(next);
    // The device copy is the offline fallback until the server confirms.
    setLocalSaveFailed(!saveRoadmapState(itemId, next));
    setRoadmapPending(itemId, true);
    saverRef.current!.queue(next);
  }

  return {
    state,
    update,
    status,
    localSaveFailed,
    retry: () => void saverRef.current!.retry(),
  };
}
