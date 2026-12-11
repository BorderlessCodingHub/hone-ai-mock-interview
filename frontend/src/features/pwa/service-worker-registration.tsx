"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  SiteLocaleProvider,
  useSiteLocale,
} from "@/features/site-locale/site-locale-provider";

import { isSessionPath } from "./update-prompt";

// Inlined by Next at build time ("" locally, "/ai-mock-interview" on Labs).
const BASE_PATH = process.env.__NEXT_ROUTER_BASEPATH ?? "";
const SW_URL = `${BASE_PATH}/sw.js`;
// No trailing slash: Next serves the basePath root as "/ai-mock-interview",
// which a "/ai-mock-interview/" scope would not control. Allowed by the
// Service-Worker-Allowed header set in next.config.ts.
const SW_SCOPE = BASE_PATH || "/";

// Set only by this tab's Reload click. `controllerchange` also fires on the
// first install (clients.claim()) and in every other open tab when one tab
// reloads; neither may reload a page that may be mid-interview.
let updateRequested = false;

const UPDATE_TOAST_ID = "hone-update-available";
// Re-check for a new worker when a tab comes back to the foreground, at most
// this often (the browser itself only checks on navigations, every 24h).
const UPDATE_CHECK_MIN_GAP_MS = 10 * 60 * 1000;

/**
 * Registers `public/sw.js` in production builds only. In development it
 * removes a worker left behind by a local `next start`, so cached chunks
 * never shadow HMR. Only registrations for this app's own scope are touched
 * (the Labs origin hosts other apps).
 *
 * A new worker version waits instead of activating on its own: once it is
 * ready, a persistent "Reload" toast offers to switch (never during an
 * interview or study session; see update-prompt.ts).
 */
export function ServiceWorkerRegistration() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      const scopeUrl = new URL(SW_SCOPE, window.location.origin).href;
      void navigator.serviceWorker
        .getRegistration(SW_SCOPE)
        .then((registration) => {
          if (registration?.scope === scopeUrl) void registration.unregister();
        });
      return;
    }

    const container = navigator.serviceWorker;
    let registration: ServiceWorkerRegistration | undefined;
    let lastCheck = Date.now();
    let reloading = false;

    // A worker only counts as an update when another one already controls the
    // page; on the very first install it activates by itself.
    const offerUpdate = (worker: ServiceWorker | null) => {
      if (worker && container.controller) setWaiting(worker);
    };

    const watch = (reg: ServiceWorkerRegistration) => {
      offerUpdate(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        installing?.addEventListener("statechange", () => {
          if (installing.state === "installed") offerUpdate(installing);
        });
      });
    };

    const register = () => {
      container
        .register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" })
        .then((reg) => {
          registration = reg;
          watch(reg);
        })
        .catch((error: unknown) => {
          console.warn("[pwa] service worker registration failed", error);
        });
    };

    // The new worker took over after "Reload": load its assets once.
    const onControllerChange = () => {
      if (!updateRequested || reloading) return;
      reloading = true;
      window.location.reload();
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible" || !registration) return;
      if (Date.now() - lastCheck < UPDATE_CHECK_MIN_GAP_MS) return;
      lastCheck = Date.now();
      registration.update().catch(() => {});
    };

    container.addEventListener("controllerchange", onControllerChange);
    document.addEventListener("visibilitychange", onVisible);

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => {
      window.removeEventListener("load", register);
      container.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!waiting) return null;
  // Mounted only after hydration (an update was found), so this provider reads
  // the shared locale cookie directly; `initialLocale` is never rendered.
  return (
    <SiteLocaleProvider initialLocale="en">
      <UpdateToast worker={waiting} />
    </SiteLocaleProvider>
  );
}

/** Shows the persistent reload toast, held back while in a session. */
function UpdateToast({ worker }: { worker: ServiceWorker }) {
  const pathname = usePathname();
  const { t } = useSiteLocale();
  const copy = t.updatePrompt;
  const dismissed = useRef(false);
  // sonner calls onDismiss for toast.dismiss() too; only a user's own dismissal
  // may silence the toast for good. Cleared when the toast is shown again.
  const programmaticDismiss = useRef(false);
  const inSession = isSessionPath(pathname);

  useEffect(() => {
    if (inSession || dismissed.current) {
      programmaticDismiss.current = true;
      toast.dismiss(UPDATE_TOAST_ID);
      return;
    }
    programmaticDismiss.current = false;
    toast(copy.message, {
      id: UPDATE_TOAST_ID,
      duration: Infinity,
      onDismiss: () => {
        if (!programmaticDismiss.current) dismissed.current = true;
      },
      action: {
        label: copy.reload,
        onClick: () => {
          updateRequested = true;
          worker.postMessage({ type: "SKIP_WAITING" });
        },
      },
    });
  }, [inSession, copy, worker]);

  useEffect(() => () => void toast.dismiss(UPDATE_TOAST_ID), []);

  return null;
}
