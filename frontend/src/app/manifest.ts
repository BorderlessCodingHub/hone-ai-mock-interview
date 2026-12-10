import type { MetadataRoute } from "next";

import { buildWebAppManifest } from "@/features/pwa/web-app-manifest";

// Generated once at build time; there is nothing request-specific in it.
export const dynamic = "force-static";

// Inlined by Next at build time ("" locally, "/ai-mock-interview" on Labs),
// like the service worker registration. Do not read NEXT_BASE_PATH here: it
// only exists while building, and on Cloudflare this route still runs in the
// Worker (OpenNext does not serve its prerendered body), where it is unset
// and the manifest would lose the basePath.
const BASE_PATH = process.env.__NEXT_ROUTER_BASEPATH ?? "";

/** Served at `<basePath>/manifest.webmanifest`. */
export default function manifest(): MetadataRoute.Manifest {
  return buildWebAppManifest(BASE_PATH);
}
