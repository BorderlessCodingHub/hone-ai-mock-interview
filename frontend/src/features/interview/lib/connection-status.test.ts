import { describe, expect, it } from "vitest";

import { gateForConnection } from "./connection-status";

describe("gateForConnection", () => {
  it("passes the composer state through while online", () => {
    expect(
      gateForConnection({ isOnline: true, canSend: true, actionsEnabled: true }),
    ).toEqual({ canSend: true, actionsEnabled: true, blockReason: null });
    expect(
      gateForConnection({ isOnline: true, canSend: false, actionsEnabled: false }),
    ).toEqual({ canSend: false, actionsEnabled: false, blockReason: null });
  });

  it("holds Send and the actions while offline, with the reason", () => {
    expect(
      gateForConnection({ isOnline: false, canSend: true, actionsEnabled: true }),
    ).toEqual({ canSend: false, actionsEnabled: false, blockReason: "offline" });
  });
});
