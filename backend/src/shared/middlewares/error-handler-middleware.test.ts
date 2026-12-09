import { afterEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { MulterError } from "multer";

import {
  BadRequestError,
  NotFoundError,
  SessionQuotaExceededError,
  TokenLimitExceededError,
  TurnInProgressError,
} from "../errors/http-errors";
import { logger } from "../logger";
import { errorHandler } from "./error-handler-middleware";

function createMockResponse() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
    setHeader: vi.fn().mockReturnThis(),
  };
  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
    setHeader: ReturnType<typeof vi.fn>;
  };
}

describe("errorHandler", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("answers 503 with user-facing copy when the database is unreachable", () => {
    const res = createMockResponse();
    const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});
    const err = Object.assign(
      new Error("Timed out fetching a new connection from the connection pool"),
      { name: "PrismaClientKnownRequestError", code: "P2024" },
    );

    errorHandler(err, { method: "POST", path: "/x" } as Request, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      message: "Hone is temporarily unavailable. Please try again in a moment.",
      code: "service_unavailable",
    });
    // The raw error is logged, not sent.
    expect(errorSpy).toHaveBeenCalledWith(
      "Timed out fetching a new connection from the connection pool",
      expect.objectContaining({ statusCode: 503 }),
    );
  });

  it("closes a started SSE stream with an error event instead of sending headers again", () => {
    const chunks: string[] = [];
    const res = {
      headersSent: true,
      writableEnded: false,
      getHeader: vi.fn(() => "text/event-stream"),
      write: vi.fn((chunk: string) => chunks.push(chunk)),
      end: vi.fn(),
      status: vi.fn(),
      json: vi.fn(),
      setHeader: vi.fn(),
    } as unknown as Response;
    vi.spyOn(logger, "error").mockImplementation(() => {});

    errorHandler(
      new Error("relation does not exist"),
      { method: "POST", path: "/s" } as Request,
      res,
      vi.fn(),
    );

    expect(res.status).not.toHaveBeenCalled();
    expect(res.setHeader).not.toHaveBeenCalled();
    const output = chunks.join("");
    expect(output).toContain("event: error");
    expect(output).toContain('"code":"stream_failed"');
    expect(output).not.toContain("relation does not exist");
    expect(output).toContain("data: [DONE]");
    expect(res.end).toHaveBeenCalled();
  });

  it("only ends a started non-SSE response", () => {
    const res = {
      headersSent: true,
      writableEnded: false,
      getHeader: vi.fn(() => "application/json"),
      write: vi.fn(),
      end: vi.fn(),
      status: vi.fn(),
    } as unknown as Response;
    vi.spyOn(logger, "error").mockImplementation(() => {});

    errorHandler(new Error("late"), {} as Request, res, vi.fn());

    expect(res.write).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });

  it("includes the error code when the HttpError has one", () => {
    const res = createMockResponse();

    errorHandler(new TurnInProgressError(), {} as Request, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: "A reply is already in progress for this interview",
      code: "turn_in_progress",
    });
  });

  it("maps HttpError to its status code and message", () => {
    const res = createMockResponse();
    const next = vi.fn();

    errorHandler(
      new NotFoundError("Resume not found"),
      {} as Request,
      res,
      next,
    );

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Resume not found" });
  });

  it("maps Multer LIMIT_FILE_SIZE to 400 Bad Request", () => {
    const res = createMockResponse();
    const next = vi.fn();
    const err = new MulterError("LIMIT_FILE_SIZE");

    errorHandler(err, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "File exceeds maximum allowed size",
    });
  });

  it("maps other Multer errors to 400 with the multer message", () => {
    const res = createMockResponse();
    const next = vi.fn();
    const err = new MulterError("LIMIT_UNEXPECTED_FILE", "file");

    errorHandler(err, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: err.message });
  });

  it("returns 500 for unknown errors", () => {
    const res = createMockResponse();
    const next = vi.fn();

    errorHandler(new Error("boom"), {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: "Internal Server Error" });
  });

  it("logs 500 once via logger.error with stack in meta", () => {
    const res = createMockResponse();
    const next = vi.fn();
    const err = new Error("boom");
    const errorSpy = vi.spyOn(logger, "error");
    const req = { method: "GET", path: "/api/test" } as Request;

    errorHandler(err, req, res, next);

    expect(errorSpy).toHaveBeenCalledOnce();
    expect(errorSpy).toHaveBeenCalledWith("boom", {
      method: "GET",
      path: "/api/test",
      statusCode: 500,
      stack: err.stack,
    });
  });

  it("logs 4xx HttpError as logger.warn", () => {
    const res = createMockResponse();
    const next = vi.fn();
    const errorSpy = vi.spyOn(logger, "error");
    const warnSpy = vi.spyOn(logger, "warn");
    const req = { method: "GET", path: "/api/resumes/1" } as Request;

    errorHandler(
      new NotFoundError("Resume not found"),
      req,
      res,
      next,
    );

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy).toHaveBeenCalledWith("Resume not found", {
      method: "GET",
      path: "/api/resumes/1",
      statusCode: 404,
    });
  });

  it("passes through BadRequestError from application code", () => {
    const res = createMockResponse();
    const next = vi.fn();

    errorHandler(
      new BadRequestError("Only PDF files are allowed"),
      {} as Request,
      res,
      next,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Only PDF files are allowed",
    });
  });

  it("maps SessionQuotaExceededError to 429 with retryAfterSeconds and Retry-After", () => {
    const res = createMockResponse();
    const next = vi.fn();
    const retryAfterSeconds = 3600;
    const err = new SessionQuotaExceededError({
      retryAfterSeconds,
      quota: "practice",
    });

    errorHandler(err, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.setHeader).toHaveBeenCalledWith(
      "Retry-After",
      String(retryAfterSeconds),
    );
    expect(res.json).toHaveBeenCalledWith({
      message: err.message,
      retryAfterSeconds,
    });
  });

  it("maps TokenLimitExceededError to 429 with message only and no Retry-After", () => {
    const res = createMockResponse();
    const next = vi.fn();
    const err = new TokenLimitExceededError();

    errorHandler(err, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith({ message: err.message });
    expect(res.setHeader).not.toHaveBeenCalledWith(
      "Retry-After",
      expect.anything(),
    );
  });

  it("emits retryAfterSeconds for duck-typed errors that are not SessionQuotaExceededError", () => {
    const res = createMockResponse();
    const next = vi.fn();
    const retryAfterSeconds = 42;
    const err = Object.assign(new Error("Quota exceeded"), {
      statusCode: 429,
      retryAfterSeconds,
    });

    errorHandler(err, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.setHeader).toHaveBeenCalledWith(
      "Retry-After",
      String(retryAfterSeconds),
    );
    expect(res.json).toHaveBeenCalledWith({
      message: "Quota exceeded",
      retryAfterSeconds,
    });
  });
});
