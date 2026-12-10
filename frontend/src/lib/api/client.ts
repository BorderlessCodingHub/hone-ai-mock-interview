import { env } from "@/config/env";

import { ApiError } from "./api-error";
import { localeHeaderFor } from "./locale-header";

export { ApiError };

/**
 * `X-Hone-Locale` with the current UI language when `url` is the Hone API
 * (NEXT_PUBLIC_SERVER_URL), empty for any other URL. Spread it into the
 * headers of every request to the API so AI-generated text comes back in the
 * language the UI is showing.
 */
export function honeLocaleHeader(url: string): Record<string, string> {
  return localeHeaderFor(url, env.NEXT_PUBLIC_SERVER_URL);
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string;
};

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = `${env.NEXT_PUBLIC_SERVER_URL}${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...honeLocaleHeader(url),
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method ?? "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: "include",
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      typeof data === "object" && data && "message" in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new ApiError(message, res.status, data);
  }

  return data as T;
}
