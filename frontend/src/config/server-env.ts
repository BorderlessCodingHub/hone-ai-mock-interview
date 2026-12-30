import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * True while `next build` collects page data. The Hone token key is a
 * runtime secret on Cloudflare, so the build gets a placeholder and the real
 * key is validated when the worker loads this module at runtime.
 */
const isNextBuild = process.env.NEXT_PHASE === "phase-production-build";

const honeJwtSecret = isNextBuild
  ? z.string().min(32).default("build-placeholder-never-used-to-sign-tokens")
  : z.string().min(32);

/** Server-only env for better-auth / Borderless (not exposed to the browser). */
export const serverEnv = createEnv({
  server: {
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url().default("http://localhost:3001"),
    BORDERLESS_API_BASE: z.url().default("https://api.borderlesscoding.com"),
    /** HS256 key for Hone access tokens; must equal the API's HONE_JWT_SECRET. */
    HONE_JWT_SECRET: honeJwtSecret,
  },
  experimental__runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
