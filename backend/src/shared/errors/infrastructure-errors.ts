/**
 * Prisma codes for a database that cannot be reached right now: server
 * unreachable (P1001), connect timeout (P1002), operation timeout (P1008),
 * connection closed (P1017), connection pool timeout (P2024).
 */
const UNAVAILABLE_PRISMA_CODES = new Set([
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
]);

/** Driver-adapter (pg) error kinds with the same meaning. */
const UNAVAILABLE_ADAPTER_KINDS = new Set([
  "DatabaseNotReachable",
  "ConnectionClosed",
  "SocketTimeout",
  "TooManyConnections",
  "TransactionAlreadyClosed",
]);

/** Socket / Postgres codes for a lost or refused connection. */
const UNAVAILABLE_SOCKET_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "57P01", // admin_shutdown
  "57P03", // cannot_connect_now
  "53300", // too_many_connections
]);

type ErrorShape = {
  name?: unknown;
  code?: unknown;
  message?: unknown;
  cause?: unknown;
};

function hasUnavailableShape(err: ErrorShape): boolean {
  if (err.name === "PrismaClientInitializationError") return true;
  if (typeof err.code === "string") {
    if (UNAVAILABLE_PRISMA_CODES.has(err.code)) return true;
    if (UNAVAILABLE_SOCKET_CODES.has(err.code)) return true;
  }
  if (
    err.name === "DriverAdapterError" &&
    typeof err.cause === "object" &&
    err.cause !== null &&
    UNAVAILABLE_ADAPTER_KINDS.has(String((err.cause as { kind?: unknown }).kind))
  ) {
    return true;
  }
  return (
    typeof err.message === "string" &&
    /timeout exceeded when trying to connect|Connection terminated unexpectedly/i.test(
      err.message,
    )
  );
}

/**
 * True for errors that mean "the database is down or overloaded right now"
 * (worth a 503 and a retry), not for bugs or bad data.
 */
export function isDatabaseUnavailableError(err: unknown): boolean {
  let current: unknown = err;
  // Follow a short cause chain: adapters wrap the socket error.
  for (let depth = 0; depth < 4; depth++) {
    if (typeof current !== "object" || current === null) return false;
    if (hasUnavailableShape(current as ErrorShape)) return true;
    current = (current as ErrorShape).cause;
  }
  return false;
}

export const SERVICE_UNAVAILABLE_MESSAGE =
  "Hone is temporarily unavailable. Please try again in a moment.";
