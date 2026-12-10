import { describe, expect, it } from "vitest";

import { buildWebAppManifest } from "./web-app-manifest";

describe("buildWebAppManifest", () => {
  it("prefixes every absolute URL with the basePath", () => {
    const manifest = buildWebAppManifest("/ai-mock-interview");

    // No trailing slash, so the scope also covers the app root itself and
    // matches the service worker scope.
    expect(manifest.id).toBe("/ai-mock-interview");
    expect(manifest.scope).toBe("/ai-mock-interview");
    expect(manifest.start_url).toBe("/ai-mock-interview/dashboard");
    expect(manifest.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/ai-mock-interview/practice",
      "/ai-mock-interview/study",
      "/ai-mock-interview/feedback",
    ]);
  });

  it("uses the origin root when there is no basePath", () => {
    const manifest = buildWebAppManifest("");

    expect(manifest.id).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.start_url).toBe("/dashboard");
    expect(manifest.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/practice",
      "/study",
      "/feedback",
    ]);
  });

  it("keeps icon paths relative to the manifest URL", () => {
    const manifest = buildWebAppManifest("/ai-mock-interview");
    const iconSources = [
      ...(manifest.icons ?? []),
      ...(manifest.shortcuts ?? []).flatMap((shortcut) => shortcut.icons ?? []),
    ].map((icon) => icon.src);

    expect(iconSources.every((src) => !src.startsWith("/"))).toBe(true);
  });
});
