import type { DashboardEvolution } from "@/types/evolution";

import { apiRequest } from "./client";

export const dashboardApi = {
  /** Weeks are counted in `timeZone` (the browser's IANA zone). */
  getEvolution(token: string, timeZone: string) {
    return apiRequest<DashboardEvolution>(
      `/api/dashboard/evolution?tz=${encodeURIComponent(timeZone)}`,
      { token },
    );
  },
};
