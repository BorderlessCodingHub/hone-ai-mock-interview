import type { Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SSE_HEARTBEAT_INTERVAL_MS, startHeartbeat } from "./sse";

function createResponse() {
  const res = {
    writableEnded: false,
    destroyed: false,
    write: vi.fn(),
  };
  return res as unknown as Response & {
    write: ReturnType<typeof vi.fn>;
    writableEnded: boolean;
    destroyed: boolean;
  };
}

describe("startHeartbeat", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes an SSE comment every 15 s", () => {
    const res = createResponse();
    const stop = startHeartbeat(res);

    vi.advanceTimersByTime(SSE_HEARTBEAT_INTERVAL_MS - 1);
    expect(res.write).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(res.write).toHaveBeenCalledWith(": ping\n\n");

    vi.advanceTimersByTime(SSE_HEARTBEAT_INTERVAL_MS * 2);
    expect(res.write).toHaveBeenCalledTimes(3);
    stop();
  });

  it("stops writing once stopped", () => {
    const res = createResponse();
    const stop = startHeartbeat(res);

    stop();
    stop();
    vi.advanceTimersByTime(SSE_HEARTBEAT_INTERVAL_MS * 4);

    expect(res.write).not.toHaveBeenCalled();
  });

  it("never writes after the response ended", () => {
    const res = createResponse();
    startHeartbeat(res);

    res.writableEnded = true;
    vi.advanceTimersByTime(SSE_HEARTBEAT_INTERVAL_MS * 4);

    expect(res.write).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
