import { describe, expect, it } from "vitest";

import { isDatabaseUnavailableError } from "./infrastructure-errors";

describe("isDatabaseUnavailableError", () => {
  it.each(["P1001", "P1002", "P1008", "P1017", "P2024"])(
    "is true for Prisma code %s",
    (code) => {
      expect(
        isDatabaseUnavailableError(Object.assign(new Error("x"), { code })),
      ).toBe(true);
    },
  );

  it("is true for a client that could not initialise", () => {
    const err = Object.assign(new Error("Can't reach database server"), {
      name: "PrismaClientInitializationError",
    });
    expect(isDatabaseUnavailableError(err)).toBe(true);
  });

  it("is true for a refused socket wrapped by the driver adapter", () => {
    const err = new Error("adapter failed", {
      cause: Object.assign(new Error("connect ECONNREFUSED"), {
        code: "ECONNREFUSED",
      }),
    });
    expect(isDatabaseUnavailableError(err)).toBe(true);
  });

  it("is true for a pg pool connect timeout", () => {
    expect(
      isDatabaseUnavailableError(
        new Error("timeout exceeded when trying to connect"),
      ),
    ).toBe(true);
  });

  it("is false for ordinary errors and constraint violations", () => {
    expect(isDatabaseUnavailableError(new Error("boom"))).toBe(false);
    expect(
      isDatabaseUnavailableError(
        Object.assign(new Error("Unique constraint"), { code: "P2002" }),
      ),
    ).toBe(false);
    expect(isDatabaseUnavailableError(null)).toBe(false);
  });
});
