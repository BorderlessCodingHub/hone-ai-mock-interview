import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emptyRoadmapState, setNote, type RoadmapState } from "./roadmap-state";
import {
  createRoadmapSaver,
  ROADMAP_SAVE_DELAY_MS,
  type RoadmapSaveStatus,
} from "./roadmap-sync";

function withDefinition(text: string): RoadmapState {
  return setNote(emptyRoadmapState(), "definition", text);
}

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("createRoadmapSaver", () => {
  let statuses: RoadmapSaveStatus["kind"][];
  const onStatus = (status: RoadmapSaveStatus) => statuses.push(status.kind);

  beforeEach(() => {
    vi.useFakeTimers();
    statuses = [];
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends only the last state after typing pauses for 800 ms", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const onSaved = vi.fn();
    const saver = createRoadmapSaver({ save, onStatus, onSaved });

    saver.queue(withDefinition("A"));
    await vi.advanceTimersByTimeAsync(500);
    saver.queue(withDefinition("AB"));
    await vi.advanceTimersByTimeAsync(ROADMAP_SAVE_DELAY_MS - 1);
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(withDefinition("AB"));
    expect(onSaved).toHaveBeenCalledWith(withDefinition("AB"));
    expect(statuses.at(-1)).toBe("saved");
    expect(statuses).toContain("saving");
  });

  it("never sends two requests at once and sends the newest state next", async () => {
    const first = deferred();
    const save = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue(undefined);
    const saver = createRoadmapSaver({ save, onStatus });

    saver.queue(withDefinition("one"));
    await vi.advanceTimersByTimeAsync(ROADMAP_SAVE_DELAY_MS);
    expect(save).toHaveBeenCalledTimes(1);

    saver.queue(withDefinition("two"));
    saver.queue(withDefinition("three"));
    await vi.advanceTimersByTimeAsync(ROADMAP_SAVE_DELAY_MS);
    // The first request is still in flight.
    expect(save).toHaveBeenCalledTimes(1);

    first.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(withDefinition("three"));
    expect(statuses.at(-1)).toBe("saved");
  });

  it("keeps the text after a failure and sends it again on retry", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    const onSaved = vi.fn();
    const saver = createRoadmapSaver({ save, onStatus, onSaved });

    saver.queue(withDefinition("kept"));
    await vi.advanceTimersByTimeAsync(ROADMAP_SAVE_DELAY_MS);
    expect(statuses.at(-1)).toBe("error");
    expect(onSaved).not.toHaveBeenCalled();

    // No automatic hammering after a failure.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(save).toHaveBeenCalledTimes(1);

    await saver.retry();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(withDefinition("kept"));
    expect(statuses.at(-1)).toBe("saved");
  });

  it("flush sends right away without waiting for the pause", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const saver = createRoadmapSaver({ save, onStatus });

    saver.queue(withDefinition("leaving"));
    await saver.flush();
    expect(save).toHaveBeenCalledWith(withDefinition("leaving"));

    // The cancelled timer does not send it a second time.
    await vi.advanceTimersByTimeAsync(ROADMAP_SAVE_DELAY_MS);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("flush with a state uploads it (one-time migration)", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const saver = createRoadmapSaver({ save, onStatus });

    await saver.flush(withDefinition("from this device"));
    expect(save).toHaveBeenCalledWith(withDefinition("from this device"));
  });

  it("does nothing on flush when nothing changed", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const saver = createRoadmapSaver({ save, onStatus });

    await saver.flush();
    expect(save).not.toHaveBeenCalled();
    expect(statuses).toEqual([]);
  });

  it("dispose cancels a pending send", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const saver = createRoadmapSaver({ save, onStatus });

    saver.queue(withDefinition("draft"));
    saver.dispose();
    await vi.advanceTimersByTimeAsync(ROADMAP_SAVE_DELAY_MS * 2);
    expect(save).not.toHaveBeenCalled();
  });
});
