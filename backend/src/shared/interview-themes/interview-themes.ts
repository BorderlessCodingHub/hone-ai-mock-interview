import { z } from "zod";

/**
 * Fixed list of interview themes. Every structured post-interview record
 * (topic outcomes, review items) is tagged with exactly one of these, so the
 * evolution charts can group interviews by theme over time.
 *
 * PT/EN labels live in the frontend (i18n). Ids are stored: add new ones,
 * never rename or remove one without a migration or a reclassification of
 * the stored records.
 */
export const THEMES = [
  "algorithms-data-structures",
  "language-fundamentals",
  "testing",
  "api-design",
  "protocols-realtime",
  "databases-modeling",
  "databases-performance",
  "data-engineering",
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
  "mobile-development",
  "devops-ci-cd",
  "cloud-infrastructure",
  "reliability-incidents",
  "ai-llm-engineering",
  "machine-learning",
  "product-thinking",
  "collaboration-leadership",
] as const;

export type Theme = (typeof THEMES)[number];

export const themeSchema = z.enum(THEMES);

export function isTheme(value: unknown): value is Theme {
  return themeSchema.safeParse(value).success;
}

/**
 * What belongs in each theme and, for the close pairs, what does not. Rendered
 * into every prompt that asks the model for a theme (formatThemeListForPrompt),
 * so the boundaries are the same everywhere.
 */
export const THEME_DESCRIPTIONS: Record<Theme, string> = {
  "algorithms-data-structures":
    "Algorithms, data structures, complexity (Big-O), coding-exercise problem solving.",
  "language-fundamentals":
    "Core features and semantics of a programming language or runtime: types, memory, closures, the event loop, generics, idioms.",
  testing:
    "Test strategy and practice: unit/integration/e2e, test pyramid, mocks, TDD, contract tests, flaky tests.",
  "api-design":
    "Designing HTTP/RPC APIs: resources, status codes, versioning, pagination, idempotency keys, error contracts. Authentication and authorization go to security-auth.",
  "protocols-realtime":
    "Network protocols and real-time delivery: HTTP semantics, TCP, WebSockets, SSE, long polling, gRPC streaming.",
  "databases-modeling":
    "Database schemas: tables, keys, relations, normalization, SQL vs NoSQL choice, migrations. Business-concept modeling goes to domain-modeling.",
  "databases-performance":
    "Query and database performance: indexes, query plans, N+1, locking, isolation levels, replication, partitioning, sharding.",
  "data-engineering":
    "Data pipelines and analytics: ETL/ELT, batch and stream processing, data warehouses and lakes, Spark, Airflow, dbt, data quality.",
  caching:
    "Caching strategies: cache-aside, write-through, invalidation, TTLs, Redis/CDN caches, stampedes, hot keys.",
  "concurrency-async":
    "Concurrency inside one process or service: threads, async/await, promises, race conditions, locks, deadlocks, worker pools.",
  "distributed-systems":
    "Coordination across machines: consistency models, CAP, consensus, distributed transactions, sagas, clock and partition failures. A broker or queue on its own goes to messaging-queues.",
  "messaging-queues":
    "Message brokers and queues: Kafka, RabbitMQ, SQS, BullMQ, pub/sub, delivery guarantees, retries, dead-letter queues, consumer idempotency.",
  "system-design":
    "End-to-end design of a whole system for scale: requirements, capacity estimates, components, data flow, bottlenecks. Code-level structure goes to architecture-patterns; cross-node consistency to distributed-systems.",
  "architecture-patterns":
    "Structuring code and services: layered/hexagonal/clean architecture, SOLID, design patterns, dependency injection, monolith vs microservices.",
  "domain-modeling":
    "Modeling business concepts and rules: DDD, entities, aggregates, bounded contexts, invariants. Database table design goes to databases-modeling.",
  "security-auth":
    "Security and identity: authentication, authorization, OAuth/OIDC, JWT, sessions, OWASP risks, secrets, encryption. The API shape itself goes to api-design.",
  observability:
    "Seeing what a system does: logs, metrics, traces, dashboards, alerts, SLIs. Incident handling and resilience go to reliability-incidents.",
  "performance-frontend":
    "Web page performance: Core Web Vitals, bundle size, rendering cost, lazy loading, image and asset optimization.",
  "frontend-architecture":
    "Structuring web front ends: components, state management, data fetching, routing, SSR/CSR, design systems, accessibility. Speed work goes to performance-frontend.",
  "mobile-development":
    "Native and cross-platform mobile apps: iOS, Android, React Native, Flutter, app lifecycle, offline storage, app store releases.",
  "devops-ci-cd":
    "Build and delivery: CI/CD pipelines, Docker, deployment strategies, infrastructure as code, release process.",
  "cloud-infrastructure":
    "Cloud services and runtime infrastructure: AWS/GCP/Azure, Kubernetes, networking, serverless, autoscaling, cost.",
  "reliability-incidents":
    "Keeping systems up: SLOs, redundancy, failover, timeouts, retries, circuit breakers, incident response, postmortems. Instrumentation itself goes to observability.",
  "ai-llm-engineering":
    "Building with LLMs: prompts, RAG, embeddings and vector search, agents and tool calling, evals, token cost, hallucinations. Classic ML model training goes to machine-learning; plain API, queue or infra work around an LLM feature takes that work's theme.",
  "machine-learning":
    "Classic machine learning and data science: feature engineering, model training and evaluation, statistics, overfitting, MLOps. LLM, agent and RAG work goes to ai-llm-engineering.",
  "product-thinking":
    "Product sense: user needs, prioritization, scope, metrics, trade-offs against business goals.",
  "collaboration-leadership":
    "Working with people: communication, code review, mentoring, conflict, ownership, leading projects and teams.",
};

/**
 * The theme list as prompt lines ("- id: description"), for the rule that
 * asks the model to pick one theme.
 */
export function formatThemeListForPrompt(indent = "  "): string {
  return THEMES.map(
    (theme) => `${indent}- ${theme}: ${THEME_DESCRIPTIONS[theme]}`,
  ).join("\n");
}

/**
 * The one rule every prompt uses to ask for a theme: a "- theme:" bullet
 * followed by the described list. Same wording in the review items
 * generator, the interview evaluation and the theme backfill.
 */
export function buildThemeRuleForPrompt(): string {
  return `- theme: exactly one id from this list, copied as is (never invent one; pick the closest, using the descriptions to decide between near themes):
${formatThemeListForPrompt("  ")}`;
}
