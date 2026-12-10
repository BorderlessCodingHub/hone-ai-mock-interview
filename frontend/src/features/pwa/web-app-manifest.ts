import type { MetadataRoute } from "next";

// Colors mirror the design tokens in src/index.css: the app is light-only
// (ThemeProvider forces "light") and every canvas paints
// --color-paper-white, while --color-jade (= --primary) is the brand disc.
const PAPER_WHITE = "#ffffff";

/**
 * Builds the web app manifest for an app served under `basePath` ("" when
 * the app lives at the origin root). Icon paths stay relative, so they
 * resolve against the manifest URL itself (and thus the basePath); every
 * other URL is absolute and must carry the basePath explicitly.
 */
export function buildWebAppManifest(basePath: string): MetadataRoute.Manifest {
  // The app root is "/ai-mock-interview" (Next serves it without a trailing
  // slash), so the scope must not end with "/" or the home page would fall
  // outside it. Matches the service worker scope.
  const appRoot = basePath || "/";

  return {
    id: appRoot,
    name: "Hone — AI Mock Interview",
    short_name: "Hone",
    description:
      "AI Mock Interview, technical interview preparation, structured feedback, guided practice with AI.",
    // Installed app opens straight into the product; logged-out users are
    // redirected to /login by the app as usual.
    start_url: `${basePath}/dashboard`,
    scope: appRoot,
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: PAPER_WHITE,
    theme_color: PAPER_WHITE,
    lang: "pt-BR",
    categories: ["education", "productivity"],
    prefer_related_applications: false,
    // Long-press menu on the installed icon (Android, desktop), mirroring the
    // phone tab bar's main sections.
    shortcuts: [
      {
        name: "Start practice",
        short_name: "Practice",
        url: `${basePath}/practice`,
        icons: [{ src: "icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Study",
        short_name: "Study",
        url: `${basePath}/study`,
        icons: [{ src: "icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Feedback",
        short_name: "Feedback",
        url: `${basePath}/feedback`,
        icons: [{ src: "icons/icon-192.png", sizes: "192x192" }],
      },
    ],
    icons: [
      {
        src: "icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
