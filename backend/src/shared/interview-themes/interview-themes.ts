import { z } from "zod";

/**
 * Fixed list of interview themes. Every structured post-interview record
 * (topic outcomes, review items) is tagged with exactly one of these, so the
 * evolution charts can group interviews by theme over time.
 *
 * PT/EN labels live in the frontend (i18n). Changing this list requires a
 * migration or a reclassification of the stored records.
 */
export const THEMES = [
  "algorithms-data-structures",
  "language-fundamentals",
  "testing",
  "api-design",
  "protocols-realtime",
  "databases-modeling",
  "databases-performance",
  "caching",
  "concurrency-async",
  "distributed-systems",
  "messaging-queues",
  "system-design",
  "architecture-patterns",
  "domain-modeling",
  "security-auth",
  "observability",
  "performance-frontend",
  "frontend-architecture",
  "devops-ci-cd",
  "cloud-infrastructure",
  "reliability-incidents",
  "ai-llm-engineering",
  "product-thinking",
  "collaboration-leadership",
] as const;

export type Theme = (typeof THEMES)[number];

export const themeSchema = z.enum(THEMES);

export function isTheme(value: unknown): value is Theme {
  return themeSchema.safeParse(value).success;
}
