import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const expected = process.env.NEXT_BASE_PATH;
if (!expected) {
  process.exit(0);
}

const nextDir = join(process.cwd(), ".next");

function fail(...lines) {
  for (const line of lines) {
    console.error(`[verify-cloudflare-basepath] ${line}`);
  }
  process.exit(1);
}

const manifestPath = join(nextDir, "routes-manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

if (manifest.basePath !== expected) {
  fail(
    `Expected basePath "${expected}" but routes-manifest has "${manifest.basePath ?? ""}".`,
    "Clear the Workers Builds cache and rebuild so OpenNext routes /ai-mock-interview/api/* correctly.",
  );
}

const hasAuthRoute = (manifest.dynamicRoutes ?? []).some(
  (route) => route.page === "/api/auth/[...all]",
);

if (!hasAuthRoute) {
  fail("Missing dynamic route /api/auth/[...all] in routes-manifest.json.");
}

// The PWA manifest: id/scope must be the app root (no trailing slash, same
// as the service worker scope) and every other absolute URL must carry the
// basePath, or the installed app opens a 404 on the shared Labs origin.
const webManifestPath = join(
  nextDir,
  "server",
  "app",
  "manifest.webmanifest.body",
);
const webManifest = JSON.parse(readFileSync(webManifestPath, "utf8"));
const startsWithBasePath = (url) =>
  typeof url === "string" &&
  (url === expected || url.startsWith(`${expected}/`));

for (const key of ["id", "scope"]) {
  if (webManifest[key] !== expected) {
    fail(
      `Expected manifest.webmanifest ${key} "${expected}" but found "${webManifest[key]}".`,
    );
  }
}

const absoluteUrls = [
  ["start_url", webManifest.start_url],
  ...(webManifest.shortcuts ?? []).map((shortcut) => [
    `shortcut "${shortcut.name}" url`,
    shortcut.url,
  ]),
];
for (const [label, url] of absoluteUrls) {
  if (!startsWithBasePath(url)) {
    fail(
      `Expected manifest.webmanifest ${label} to start with "${expected}" but found "${url}".`,
    );
  }
}

// NEXT_BASE_PATH only exists while building. On Cloudflare, OpenNext runs
// route handlers in the Worker even when they were prerendered, so any
// server code reading it at runtime silently loses the basePath (this is how
// the manifest above shipped without it). Use the build-time inlined
// process.env.__NEXT_ROUTER_BASEPATH instead.
function findRuntimeReads(dir) {
  const hits = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      hits.push(...findRuntimeReads(path));
    } else if (
      /\.[cm]?js$/.test(entry.name) &&
      readFileSync(path, "utf8").includes("process.env.NEXT_BASE_PATH")
    ) {
      hits.push(path);
    }
  }
  return hits;
}

const runtimeReads = findRuntimeReads(join(nextDir, "server"));
if (runtimeReads.length > 0) {
  fail(
    "Server bundles read process.env.NEXT_BASE_PATH at runtime, where it is unset on Cloudflare:",
    ...runtimeReads.map((path) => `  ${path}`),
    "Use process.env.__NEXT_ROUTER_BASEPATH (inlined at build time) instead.",
  );
}

console.log(
  `[verify-cloudflare-basepath] OK basePath=${manifest.basePath} auth route present, PWA manifest URLs prefixed`,
);
