import { describe, expect, it } from "vitest";

import { shouldShowGetStartedTips } from "./get-started";
import { makeSession } from "./test-fixtures";

const finished = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeSession({ id: `done-${index}` }),
  );

describe("shouldShowGetStartedTips", () => {
  it("shows for a new user and up to 2 finished interviews", () => {
    expect(shouldShowGetStartedTips([])).toBe(true);
    expect(shouldShowGetStartedTips(finished(2))).toBe(true);
  });

  it("hides from the 3rd finished interview on", () => {
    expect(shouldShowGetStartedTips(finished(3))).toBe(false);
    expect(shouldShowGetStartedTips(finished(7))).toBe(false);
  });

  it("does not count unfinished interviews", () => {
    const open = Array.from({ length: 4 }, (_, index) =>
      makeSession({ id: `open-${index}`, isFinished: false }),
    );
    expect(shouldShowGetStartedTips([...finished(2), ...open])).toBe(true);
  });
});
