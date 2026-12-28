import { afterEach, describe, expect, it, vi } from "vitest";

const capture = vi.hoisted(() => vi.fn());
vi.mock("posthog-js", () => ({ default: { capture } }));

import { trackEvent } from "./analytics";

describe("trackEvent", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    capture.mockReset();
  });

  it("sends the study note event with only the field and the first-note flag", () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");

    trackEvent({
      name: "study_note_saved",
      properties: { field: "trade_off", is_first_note_for_item: true },
    });

    expect(capture).toHaveBeenCalledWith("study_note_saved", {
      field: "trade_off",
      is_first_note_for_item: true,
    });
  });

  it("sends nothing when PostHog is not configured", () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");

    trackEvent({
      name: "study_note_saved",
      properties: { field: "definition", is_first_note_for_item: false },
    });

    expect(capture).not.toHaveBeenCalled();
  });
});
