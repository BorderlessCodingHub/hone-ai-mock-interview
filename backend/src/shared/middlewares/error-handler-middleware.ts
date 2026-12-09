import type { ErrorRequestHandler, Response } from "express";
import multer from "multer";

import {
  BadRequestError,
  HttpError,
  ServiceUnavailableError,
} from "../errors/http-errors";
import {
  isDatabaseUnavailableError,
  SERVICE_UNAVAILABLE_MESSAGE,
} from "../errors/infrastructure-errors";
import { logger } from "../logger";
import { toStreamErrorPayload } from "../utils/stream-error";
import { writeDone, writeEvent } from "../utils/sse";

function isHttpErrorLike(err: unknown): err is HttpError {
  return (
    err instanceof Error &&
    "statusCode" in err &&
    typeof (err as { statusCode: unknown }).statusCode === "number"
  );
}

function getRetryAfterSeconds(err: {
  retryAfterSeconds?: unknown;
}): number | undefined {
  return typeof err.retryAfterSeconds === "number"
    ? err.retryAfterSeconds
    : undefined;
}

function toHttpError(err: unknown): HttpError | null {
  // Route modules are loaded via a runtime dynamic import() (see config/routes.ts),
  // which the bundler cannot inline. That gives them a separate module instance of
  // HttpError than this bundled file, so `instanceof HttpError` fails even for real
  // HttpError subclasses thrown from route handlers. Fall back to a structural check.
  if (err instanceof HttpError || isHttpErrorLike(err)) {
    return err as HttpError;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return new BadRequestError("File exceeds maximum allowed size");
    }
    return new BadRequestError(err.message);
  }

  if (isDatabaseUnavailableError(err)) {
    return new ServiceUnavailableError(
      SERVICE_UNAVAILABLE_MESSAGE,
      "service_unavailable",
    );
  }

  return null;
}

/**
 * An error after the response started (an SSE stream already sent its 200)
 * can no longer become a JSON error. Close the stream cleanly instead: an
 * SSE error event the client understands, then [DONE]. Writing new headers
 * here would throw ERR_HTTP_HEADERS_SENT and drop the socket.
 */
function endStartedResponse(err: unknown, res: Response): void {
  if (res.writableEnded) return;

  const contentType = String(res.getHeader?.("Content-Type") ?? "");
  if (contentType.includes("text/event-stream")) {
    writeEvent(res, "error", toStreamErrorPayload(err));
    writeDone(res);
  }
  res.end();
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    logger.error(
      err instanceof Error ? err.message : "Error after response started",
      {
        method: req.method,
        path: req.path,
        headersSent: true,
        stack: err instanceof Error ? err.stack : undefined,
      },
    );
    endStartedResponse(err, res);
    return;
  }

  const httpError = toHttpError(err);
  const isHttpError = httpError !== null;
  const statusCode = isHttpError ? httpError.statusCode : 500;
  const message = isHttpError ? httpError.message : "Internal Server Error";

  const requestMeta = {
    method: req.method,
    path: req.path,
  };

  if (statusCode >= 500) {
    // The raw error (e.g. Prisma's), not the copy sent to the client.
    const logMessage =
      err instanceof Error ? err.message : "Internal Server Error";
    const stack = err instanceof Error ? err.stack : undefined;
    logger.error(logMessage, { ...requestMeta, statusCode, stack });
  } else if (statusCode >= 400) {
    logger.warn(message, { ...requestMeta, statusCode });
  }

  const code =
    isHttpError && typeof httpError.code === "string"
      ? httpError.code
      : undefined;
  const body = code !== undefined ? { message, code } : { message };

  const retryAfterSeconds = isHttpError
    ? getRetryAfterSeconds(httpError as { retryAfterSeconds?: unknown })
    : undefined;

  if (retryAfterSeconds !== undefined) {
    res.setHeader("Retry-After", String(retryAfterSeconds));
    res.status(statusCode).json({ ...body, retryAfterSeconds });
    return;
  }

  res.status(statusCode).json(body);
};
