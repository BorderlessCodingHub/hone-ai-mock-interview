import express from "express";
import { MemoryStore, type Store } from "express-rate-limit";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import { logger } from "../logger";
import { errorHandler } from "./error-handler-middleware";

vi.mock("@/config/env", () => ({
  env: {
    RATE_LIMIT_AI_WINDOW_MS: 60_000,
    RATE_LIMIT_AI_MAX: 2,
    RATE_LIMIT_INTERNAL_WINDOW_MS: 60_000,
    RATE_LIMIT_INTERNAL_MAX: 2,
  },
}));

const { aiRateLimitKeyGenerator, makeAiRateLimiter, makeInternalRateLimiter } =
  await import("./rate-limit-middleware");

describe("aiRateLimitKeyGenerator", () => {
  it("returns String(req.userId) when userId is set", () => {
    const req = { userId: 42 } as express.Request;
    expect(aiRateLimitKeyGenerator(req)).toBe("42");
  });

  it("throws when req.userId is undefined", () => {
    const req = {} as express.Request;
    expect(() => aiRateLimitKeyGenerator(req)).toThrow(
      "aiRateLimiter: req.userId is not set",
    );
  });
});

describe("makeAiRateLimiter", () => {
  it("returns 429 after the configured max requests", async () => {
    const app = express();
    const limiter = makeAiRateLimiter(new MemoryStore());

    app.use((req, _res, next) => {
      req.userId = 1;
      next();
    });
    app.get("/test", limiter, (_req, res) => {
      res.status(200).json({ ok: true });
    });

    await request(app).get("/test").expect(200);
    await request(app).get("/test").expect(200);

    const response = await request(app).get("/test").expect(429);

    expect(response.body).toEqual({
      message: "Too many requests, please try again later.",
    });
  });

  it("gives independent quotas per userId", async () => {
    const app = express();
    const limiter = makeAiRateLimiter(new MemoryStore());

    app.get(
      "/test",
      (req, _res, next) => {
        req.userId = Number(req.query.userId);
        next();
      },
      limiter,
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );

    await request(app).get("/test?userId=1").expect(200);
    await request(app).get("/test?userId=1").expect(200);
    await request(app).get("/test?userId=1").expect(429);

    await request(app).get("/test?userId=2").expect(200);
    await request(app).get("/test?userId=2").expect(200);
  });

  it("lets the request through and logs when store.increment rejects", async () => {
    const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});
    const failingStore: Store = {
      increment: () => Promise.reject(new Error("store down")),
      decrement: () => {},
      resetKey: () => {},
    };
    const limiter = makeAiRateLimiter(failingStore);

    const app = express();
    app.use((req, _res, next) => {
      req.userId = 1;
      next();
    });
    app.get("/test", limiter, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.use(errorHandler);

    const response = await request(app).get("/test").expect(200);

    expect(response.body).toEqual({ ok: true });
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("error from store"),
      { error: "store down" },
    );
    errorSpy.mockRestore();
  });

  it("returns 500 when req.userId is missing (no IP fallback)", async () => {
    const app = express();
    const limiter = makeAiRateLimiter(new MemoryStore());

    app.get("/test", limiter, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.use(errorHandler);

    const response = await request(app).get("/test").expect(500);

    expect(response.body).toEqual({ message: "Internal Server Error" });
  });
});

describe("makeInternalRateLimiter", () => {
  function makeApp(store: Store = new MemoryStore()) {
    const app = express();
    app.set("trust proxy", 1);
    app.use("/internal", makeInternalRateLimiter(store));
    app.post("/internal/ok", (_req, res) => {
      res.status(204).end();
    });
    app.post("/internal/denied", (_req, res) => {
      res.status(401).json({ message: "Unauthorized" });
    });
    app.use(errorHandler);
    return app;
  }

  it("returns 429 after the configured max failed requests per IP", async () => {
    const app = makeApp();

    await request(app).post("/internal/denied").expect(401);
    await request(app).post("/internal/denied").expect(401);

    const response = await request(app).post("/internal/denied").expect(429);
    expect(response.body).toEqual({
      message: "Too many requests, please try again later.",
    });

    await request(app).post("/internal/ok").expect(429);
  });

  it("does not count successful requests", async () => {
    const app = makeApp();

    for (let i = 0; i < 5; i++) {
      await request(app).post("/internal/ok").expect(204);
    }
    await request(app).post("/internal/denied").expect(401);
  });

  it("keys by the client IP forwarded by the proxy", async () => {
    const app = makeApp();

    for (let i = 0; i < 2; i++) {
      await request(app)
        .post("/internal/denied")
        .set("X-Forwarded-For", "203.0.113.1")
        .expect(401);
    }
    await request(app)
      .post("/internal/denied")
      .set("X-Forwarded-For", "203.0.113.1")
      .expect(429);

    await request(app)
      .post("/internal/denied")
      .set("X-Forwarded-For", "203.0.113.2")
      .expect(401);
  });

  it("lets the request through when the store fails", async () => {
    const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});
    const app = makeApp({
      increment: () => Promise.reject(new Error("store down")),
      decrement: () => {},
      resetKey: () => {},
    });

    await request(app).post("/internal/ok").expect(204);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
