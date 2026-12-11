import { afterEach, describe, expect, it, vi } from "vitest";

import { isOffline } from "./use-online-status";

describe("isOffline", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is true only when the browser reports no network", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(isOffline()).toBe(true);
    vi.stubGlobal("navigator", { onLine: true });
    expect(isOffline()).toBe(false);
  });

  it("is false where there is no navigator (server)", () => {
    vi.stubGlobal("navigator", undefined);
    expect(isOffline()).toBe(false);
  });
});
