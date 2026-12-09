export class HttpError extends Error {
  readonly statusCode: number;
  /** Stable, machine-readable reason sent to the client next to `message`. */
  readonly code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    if (code !== undefined) {
      this.code = code;
    }
  }
}

export class BadRequestError extends HttpError {
  constructor(message = "Bad Request") {
    super(message, 400);
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = "Unauthorized") {
    super(message, 401);
  }
}

export class NotFoundError extends HttpError {
  constructor(message = "Not Found") {
    super(message, 404);
  }
}

export class ConflictError extends HttpError {
  constructor(message = "Conflict", code?: string) {
    super(message, 409, code);
  }
}

/**
 * Another turn of the same session is still being answered (double tap, a
 * second tab, or a resend while the first reply is still streaming).
 */
export class TurnInProgressError extends ConflictError {
  constructor(message = "A reply is already in progress for this interview") {
    super(message, "turn_in_progress");
  }
}

export class BadGatewayError extends HttpError {
  constructor(message = "Bad Gateway") {
    super(message, 502);
  }
}

export class GatewayTimeoutError extends HttpError {
  constructor(message = "Gateway Timeout") {
    super(message, 504);
  }
}

export class ServiceUnavailableError extends HttpError {
  constructor(message = "Service Unavailable", code?: string) {
    super(message, 503, code);
  }
}

export class TokenLimitExceededError extends HttpError {
  constructor(
    message = "Monthly token usage limit reached. Your quota resets at the start of next month.",
  ) {
    super(message, 429);
  }
}

type SessionQuotaKind = "practice" | "study";

const SESSION_QUOTA_MESSAGES: Record<SessionQuotaKind, string> = {
  practice:
    "Practice session limit reached. You can start another after the waiting period.",
  study:
    "Study session limit reached. You can start another after the waiting period.",
};

export class SessionQuotaExceededError extends HttpError {
  readonly retryAfterSeconds: number;
  readonly quota: SessionQuotaKind;

  constructor(params: {
    retryAfterSeconds: number;
    quota: SessionQuotaKind;
  }) {
    super(SESSION_QUOTA_MESSAGES[params.quota], 429);
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.quota = params.quota;
  }
}
