import { QueryCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { APP_MESSAGES } from "@/features/app-locale/messages";
import { currentLocale, getErrorMessage } from "@/lib/api/error-copy";
import { isOffline } from "@/lib/use-online-status";

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      // A first load that fails has no data, and its page renders an inline
      // error with a retry button. Toast only when a background refetch fails
      // while stale data is still on screen, so errors aren't shown twice.
      if (query.state.data === undefined) return;

      // Offline, every refetch fails; the offline banner already says why.
      if (isOffline()) return;

      // Outside React: read the UI language from the shared locale cookie.
      const locale = currentLocale();
      const t = APP_MESSAGES[locale];
      toast.error(getErrorMessage(error, t.errors.refreshFailed, locale), {
        action: {
          label: t.common.retry,
          onClick: () => {
            void query.invalidate();
          },
        },
      });
    },
  }),
});
