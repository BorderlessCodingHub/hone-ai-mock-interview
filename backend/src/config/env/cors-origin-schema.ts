import { z } from "zod";

/**
 * CORS_ORIGIN: comma-separated allow-list of browser origins
 * (scheme://host[:port], http/https only). A trailing slash is accepted and
 * dropped; paths, query strings and the `*` wildcard are rejected, because
 * the API answers with credentials enabled.
 */
export function corsOriginList() {
  return z
    .string()
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    )
    .pipe(
      z
        .array(
          z
            .string()
            .refine((origin) => origin !== "*", {
              message:
                "wildcard origin is not allowed (credentials are enabled)",
            })
            .pipe(z.url({ protocol: /^https?$/ }))
            .refine(
              (origin) => {
                // Invalid URLs were already reported by z.url() above.
                if (!URL.canParse(origin)) return true;
                const url = new URL(origin);
                return url.pathname === "/" && !url.search && !url.hash;
              },
              { message: "must be an origin without path, query or hash" },
            )
            .transform((origin) => new URL(origin).origin),
        )
        .min(1, { message: "at least one origin is required" }),
    );
}
