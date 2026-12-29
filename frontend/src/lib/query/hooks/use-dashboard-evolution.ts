"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/session-provider";
import { defaultTimeZone } from "@/features/dashboard/lib/local-date";
import { dashboardApi } from "@/lib/api/dashboard";
import { usersApi } from "@/lib/api/users";
import type { DashboardEvolution } from "@/types/evolution";

import { queryKeys } from "../keys";

/** The dashboard's "Your evolution" data, weeks in the browser's zone. */
export function useDashboardEvolution() {
  const { fetchWithAuth, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.dashboardEvolution,
    queryFn: () =>
      fetchWithAuth((token) =>
        dashboardApi.getEvolution(token, defaultTimeZone()),
      ),
    enabled: isAuthenticated,
  });
}

/** Saves the weekly goal and shows it at once on the cached evolution. */
export function useUpdateWeeklyGoal() {
  const { fetchWithAuth } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (weeklyGoal: number | null) =>
      fetchWithAuth((token) => usersApi.patchWeeklyGoal(token, weeklyGoal)),
    onSuccess: ({ weeklyGoal }) => {
      queryClient.setQueryData<DashboardEvolution>(
        queryKeys.dashboardEvolution,
        (current) => (current ? { ...current, weeklyGoal } : current),
      );
    },
  });
}
