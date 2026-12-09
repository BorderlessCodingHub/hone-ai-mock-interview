import { describe, expect, it } from "vitest";

import { createTurnGate, createTurnId } from "./turn-gate";

describe("createTurnGate", () => {
  it("lets only the first of two immediate sends through", () => {
    const gate = createTurnGate();

    expect(gate.tryEnter()).toBe(true);
    // Second tap in the same tick, before any re-render.
    expect(gate.tryEnter()).toBe(false);
    expect(gate.isBusy).toBe(true);
  });

  it("opens again once the turn is over", () => {
    const gate = createTurnGate();

    gate.tryEnter();
    gate.leave();

    expect(gate.isBusy).toBe(false);
    expect(gate.tryEnter()).toBe(true);
  });

  it("blocks a racing Start / auto-start / action while a turn runs", async () => {
    const gate = createTurnGate();
    const sent: string[] = [];

    async function send(label: string) {
      if (!gate.tryEnter()) return;
      try {
        sent.push(label);
        await Promise.resolve();
      } finally {
        gate.leave();
      }
    }

    await Promise.all([send("auto-start"), send("start"), send("skip")]);

    expect(sent).toEqual(["auto-start"]);
  });
});

describe("createTurnId", () => {
  it("returns a fresh UUID each time", () => {
    const a = createTurnId();
    const b = createTurnId();

    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(a).not.toBe(b);
  });
});
