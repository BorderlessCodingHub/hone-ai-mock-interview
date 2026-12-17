import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { Express } from "express";

import prisma from "@/infrastructure/database";

async function createAppWithSwagger(enabled: boolean): Promise<Express> {
  process.env.SWAGGER_ENABLED = String(enabled);
  vi.resetModules();
  const { createApp } = await import("@/config/app");
  return createApp();
}

describe("API docs E2E", () => {
  const previousFlag = process.env.SWAGGER_ENABLED;

  afterEach(() => {
    if (previousFlag === undefined) {
      delete process.env.SWAGGER_ENABLED;
    } else {
      process.env.SWAGGER_ENABLED = previousFlag;
    }
    vi.resetModules();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("returns 404 for the docs when SWAGGER_ENABLED is off", async () => {
    const app = await createAppWithSwagger(false);

    for (const path of ["/api-docs", "/api-docs/", "/api-docs.json"]) {
      const response = await request(app).get(path);

      expect(response.status, path).toBe(404);
      expect(response.body).toEqual({ message: "Not Found" });
    }
  });

  it("serves the docs without local auth paths when SWAGGER_ENABLED is on", async () => {
    const app = await createAppWithSwagger(true);

    const ui = await request(app).get("/api-docs/");
    expect(ui.status).toBe(200);
    expect(ui.headers["content-type"]).toContain("text/html");

    const response = await request(app).get("/api-docs.json");
    expect(response.status).toBe(200);
    expect(response.body.openapi).toBeDefined();
    expect(response.body.paths?.["/api/auth/login"]).toBeUndefined();
    expect(response.body.paths?.["/api/auth/signup"]).toBeUndefined();
  });
});
