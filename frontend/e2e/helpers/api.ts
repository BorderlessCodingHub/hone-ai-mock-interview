import type { Page, Request } from "@playwright/test";

// The e2e build points at this server, which is never running: every API
// call must be answered by a route stub.
export const API = "http://localhost:3999";
// E2E_PORT: run the suite on another port when 3100 is taken.
export const ORIGIN = `http://localhost:${process.env.E2E_PORT ?? 3100}`;

/** CORS headers for a stubbed API response to the app's origin. */
export const apiHeaders = {
  "access-control-allow-origin": ORIGIN,
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "authorization, content-type, x-hone-locale",
  "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

export type SseEvent = { event: string; data: unknown };

/**
 * An SSE body in the backend's format (src/lib/api/sse-stream.ts): one
 * `event:` / `data:` block per event, then the `[DONE]` marker.
 */
export function sseBody(events: SseEvent[]): string {
  return [
    ...events.map(
      ({ event, data }) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
    ),
    "data: [DONE]\n\n",
  ].join("");
}

export type StubResponse =
  | { status?: number; json: unknown }
  | { status?: number; sse: SseEvent[] };

export type StubHandler = (request: {
  method: string;
  path: string;
  searchParams: URLSearchParams;
  request: Request;
}) => StubResponse | undefined;

/**
 * Stubs the whole API with `handler`. Preflights are answered here; a call
 * the handler does not know gets a 501 and is listed in the returned array,
 * so a test can assert that nothing reached the API unstubbed. `delayMs`
 * holds every answer back, like a slow network.
 */
export async function stubApi(
  page: Page,
  handler: StubHandler,
  { delayMs = 0 }: { delayMs?: number } = {},
): Promise<string[]> {
  const unhandled: string[] = [];
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === "OPTIONS") {
      return route.fulfill({ status: 204, headers: apiHeaders });
    }
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    const url = new URL(request.url());
    const response = handler({
      method,
      path: url.pathname,
      searchParams: url.searchParams,
      request,
    });
    if (!response) {
      unhandled.push(`${method} ${url.pathname}${url.search}`);
      return route.fulfill({
        status: 501,
        headers: apiHeaders,
        json: { message: `Not stubbed: ${method} ${url.pathname}` },
      });
    }
    if ("sse" in response) {
      return route.fulfill({
        status: response.status ?? 200,
        headers: { ...apiHeaders, "content-type": "text/event-stream" },
        body: sseBody(response.sse),
      });
    }
    return route.fulfill({
      status: response.status ?? 200,
      headers: apiHeaders,
      json: response.json,
    });
  });
  return unhandled;
}
