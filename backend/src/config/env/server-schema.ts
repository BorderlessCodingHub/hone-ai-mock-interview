import type { StandardSchemaV1 } from "@t3-oss/env-core";
import { z } from "zod";
import { corsOriginList } from "./cors-origin-schema";

/** Server-side environment variable validators (MVC, SMTP, rate limit). */
export const serverEnv = {
  // Database
  DATABASE_URL: z.string().min(1),

  // Server
  PORT: z.coerce.number().default(3000),
  CORS_ORIGIN: corsOriginList(),
  FRONTEND_URL: z.url(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  // Swagger UI + OpenAPI JSON at /api-docs (off unless explicitly enabled)
  SWAGGER_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000), // 15 minutes
  RATE_LIMIT_MAX: z.coerce.number().default(20),
  RATE_LIMIT_AI_WINDOW_MS: z.coerce.number().default(900000), // 15 minutes
  RATE_LIMIT_AI_MAX: z.coerce.number().default(60),
  // /internal/* routes: failed requests per IP per window
  RATE_LIMIT_INTERNAL_WINDOW_MS: z.coerce.number().default(60000), // 1 minute
  RATE_LIMIT_INTERNAL_MAX: z.coerce.number().default(60),

  // Token usage limits (monthly per user, UTC calendar month)
  TOKEN_LIMIT_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  TOKEN_LIMIT_MONTHLY_MAX: z.coerce.number().default(500_000),

  // Session create quota (sliding window; practice = InterviewSession, study = ReviewSession)
  SESSION_QUOTA_PRACTICE_MAX: z.coerce.number().default(3),
  SESSION_QUOTA_STUDY_MAX: z.coerce.number().default(3),
  SESSION_QUOTA_WINDOW_MS: z.coerce.number().default(14400000),

  // OpenAI (mock interview)
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_MODEL_INTERVIEW: z.string().default("gpt-6.2-sol"),
  OPENAI_MODEL_EXTRACTION: z.string().default("gpt-6-luna"),
  OPENAI_MODEL_REVIEW: z.string().default("gpt-6-luna"),
  // Per-request limits for the interview / review models: how long one call
  // may wait for OpenAI to answer, and how many times it is retried (the
  // LangChain default is 6 retries with backoff, minutes in the worst case).
  OPENAI_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(120_000),
  OPENAI_MAX_RETRIES: z.coerce.number().int().min(0).default(2),

  // AssemblyAI (speech-to-text)
  ASSEMBLYAI_API_KEY: z.string().min(1),

  // Review sessions
  REVIEW_SESSION_QUESTION_COUNT: z.coerce.number().default(3),

  // Cloudflare R2 (object storage)
  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET_NAME: z.string().min(1),
  R2_ENDPOINT: z.string().url().optional(),

  // Redis (BullMQ + Borderless opaque session store)
  REDIS_URL: z.string().default("redis://localhost:6379"),

  // Server-to-server sync of Borderless opaque access tokens (Next.js → Express)
  INTERNAL_AUTH_SYNC_SECRET: z.string().min(32),

  // HS256 key for Hone access tokens; the Next.js server signs with the same value
  HONE_JWT_SECRET: z.string().min(32),

  // Résumé uploads
  RESUME_MAX_BYTES: z.coerce.number().default(5_242_880), // 5 MB

  // Transcription uploads
  TRANSCRIBE_MAX_BYTES: z.coerce.number().default(5_242_880), // 5 MB

  // Set by Railway on every deploy; scopes once-per-deploy worker jobs
  RAILWAY_DEPLOYMENT_ID: z.string().min(1).optional(),
} as const;

export const serverEnvSchema = z.object(serverEnv).transform((data) => ({
  ...data,
  R2_ENDPOINT:
    data.R2_ENDPOINT ??
    `https://${data.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
}));

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function formatEnvValidationIssues(
  issues: readonly StandardSchemaV1.Issue[],
): string {
  const lines = issues.map((issue) => {
    const path = issue.path?.map(String).join(".") || "(root)";
    return `  - ${path}: ${issue.message}`;
  });
  return `Invalid environment variables:\n${lines.join("\n")}`;
}
