import type { Theme } from "@/shared/interview-themes/interview-themes";

export type ThemeCase = {
  topic: string;
  angle: string;
  description: string;
  expected: Theme;
};

/**
 * Labeled review items for the offline theme eval (run-theme-eval.ts). Every
 * theme has at least two cases; the close pairs named in THEME_DESCRIPTIONS
 * have several, and some items are in Portuguese like real PT interviews.
 */
export const THEME_CASES: ThemeCase[] = [
  // algorithms-data-structures
  {
    topic: "Binary search",
    angle: "off-by-one on boundaries",
    description:
      "Practice writing binary search with inclusive and exclusive bounds and explain the loop invariant.",
    expected: "algorithms-data-structures",
  },
  {
    topic: "Complexidade de algoritmos",
    angle: "análise Big-O de loops aninhados",
    description:
      "Treine estimar a complexidade de tempo e espaço de soluções com hash maps e loops aninhados.",
    expected: "algorithms-data-structures",
  },
  {
    topic: "Graphs",
    angle: "BFS vs DFS for shortest path",
    description:
      "Review when BFS finds the shortest path in unweighted graphs and when Dijkstra is needed.",
    expected: "algorithms-data-structures",
  },
  // language-fundamentals
  {
    topic: "JavaScript event loop",
    angle: "microtasks vs macrotasks order",
    description:
      "Explain why a resolved promise callback runs before a setTimeout of 0 ms.",
    expected: "language-fundamentals",
  },
  {
    topic: "TypeScript generics",
    angle: "constraining type parameters",
    description:
      "Practice writing generic functions with extends constraints and inferring return types.",
    expected: "language-fundamentals",
  },
  {
    topic: "Closures",
    angle: "captured variables in loops",
    description:
      "Describe how closures capture variables and the classic var-in-loop bug.",
    expected: "language-fundamentals",
  },
  // testing
  {
    topic: "Test pyramid",
    angle: "balancing unit and e2e tests",
    description:
      "Explain how many tests to keep at each level and why e2e tests should be few.",
    expected: "testing",
  },
  {
    topic: "Mocks",
    angle: "mocking the database in unit tests",
    description:
      "Discuss when to mock a repository versus using a test container for integration tests.",
    expected: "testing",
  },
  {
    topic: "Testes instáveis",
    angle: "flaky tests por dependência de tempo",
    description:
      "Aprenda a controlar relógio e aleatoriedade para tornar testes determinísticos.",
    expected: "testing",
  },
  // api-design
  {
    topic: "REST API versioning",
    angle: "breaking changes for mobile clients",
    description:
      "Compare URL and header versioning and how to deprecate an endpoint safely.",
    expected: "api-design",
  },
  {
    topic: "Idempotency keys",
    angle: "retrying a payment request",
    description:
      "Design a POST endpoint that charges the customer only once when the client retries.",
    expected: "api-design",
  },
  {
    topic: "Pagination",
    angle: "cursor vs offset pagination",
    description:
      "Explain why cursor pagination stays stable when rows are inserted between pages.",
    expected: "api-design",
  },
  // protocols-realtime
  {
    topic: "Server-Sent Events",
    angle: "reconnection and last event id",
    description:
      "Explain how an SSE client resumes a stream after a dropped connection.",
    expected: "protocols-realtime",
  },
  {
    topic: "WebSockets",
    angle: "WebSockets vs long polling",
    description:
      "Compare WebSockets, long polling and SSE for a live chat feature.",
    expected: "protocols-realtime",
  },
  {
    topic: "HTTP/2",
    angle: "multiplexing and head-of-line blocking",
    description:
      "Describe what HTTP/2 multiplexing fixes and what TCP-level blocking remains.",
    expected: "protocols-realtime",
  },
  // databases-modeling
  {
    topic: "Normalization",
    angle: "when to denormalize",
    description:
      "Practice designing tables up to 3NF and justify denormalizing a read-heavy report.",
    expected: "databases-modeling",
  },
  {
    topic: "Modelagem relacional",
    angle: "relação muitos-para-muitos",
    description:
      "Modele pedidos e produtos com tabela de junção e chaves estrangeiras.",
    expected: "databases-modeling",
  },
  {
    topic: "SQL vs NoSQL",
    angle: "choosing a document store",
    description:
      "Explain when a document database fits the data shape better than a relational schema.",
    expected: "databases-modeling",
  },
  // databases-performance
  {
    topic: "Database indexes",
    angle: "composite index column order",
    description:
      "Explain how a composite index is used by WHERE and ORDER BY and read the query plan.",
    expected: "databases-performance",
  },
  {
    topic: "N+1 queries",
    angle: "ORM lazy loading",
    description:
      "Spot N+1 queries in an ORM and fix them with eager loading or batching.",
    expected: "databases-performance",
  },
  {
    topic: "Transaction isolation",
    angle: "phantom reads under read committed",
    description:
      "Describe isolation levels and which anomalies each allows in Postgres.",
    expected: "databases-performance",
  },
  // data-engineering
  {
    topic: "ETL pipelines",
    angle: "incremental loads",
    description:
      "Design an ETL job that loads only changed rows into the warehouse each night.",
    expected: "data-engineering",
  },
  {
    topic: "Stream processing",
    angle: "windowed aggregations in Spark",
    description:
      "Explain tumbling and sliding windows and late events in a streaming job.",
    expected: "data-engineering",
  },
  {
    topic: "Data warehouse",
    angle: "star schema for analytics",
    description:
      "Model fact and dimension tables in dbt for a sales dashboard.",
    expected: "data-engineering",
  },
  // caching
  {
    topic: "Cache invalidation",
    angle: "write-path invalidation",
    description:
      "Explain how to keep a Redis cache consistent when the underlying row changes.",
    expected: "caching",
  },
  {
    topic: "Cache stampede",
    angle: "hot key expiring under load",
    description:
      "Describe request coalescing and jittered TTLs to avoid a thundering herd.",
    expected: "caching",
  },
  // concurrency-async
  {
    topic: "Race conditions",
    angle: "check-then-act in a counter",
    description:
      "Explain a lost update between two threads and fix it with a lock or atomic operation.",
    expected: "concurrency-async",
  },
  {
    topic: "Promise.all",
    angle: "limiting parallel requests",
    description:
      "Practice running async tasks with a concurrency limit and handling partial failures.",
    expected: "concurrency-async",
  },
  {
    topic: "Deadlocks",
    angle: "lock ordering",
    description:
      "Describe how two threads deadlock and how consistent lock ordering prevents it.",
    expected: "concurrency-async",
  },
  // distributed-systems
  {
    topic: "CAP theorem",
    angle: "behavior during a network partition",
    description:
      "Explain what a CP and an AP store do when replicas cannot talk to each other.",
    expected: "distributed-systems",
  },
  {
    topic: "Saga pattern",
    angle: "compensating a failed step across services",
    description:
      "Design a checkout saga across order, payment and stock services with compensations.",
    expected: "distributed-systems",
  },
  {
    topic: "Consenso",
    angle: "eleição de líder no Raft",
    description:
      "Explique como o Raft elege um líder e mantém o log replicado consistente.",
    expected: "distributed-systems",
  },
  // messaging-queues
  {
    topic: "Kafka",
    angle: "consumer group rebalancing",
    description:
      "Explain partitions, consumer groups and what happens to offsets on rebalance.",
    expected: "messaging-queues",
  },
  {
    topic: "Dead-letter queues",
    angle: "poison messages",
    description:
      "Describe retries with backoff and moving poison messages to a DLQ in RabbitMQ.",
    expected: "messaging-queues",
  },
  {
    topic: "At-least-once delivery",
    angle: "idempotent consumers",
    description:
      "Make a queue consumer safe when the broker delivers the same message twice.",
    expected: "messaging-queues",
  },
  // system-design
  {
    topic: "URL shortener design",
    angle: "capacity estimation",
    description:
      "Estimate storage and QPS for a URL shortener and sketch its components.",
    expected: "system-design",
  },
  {
    topic: "Design a news feed",
    angle: "fan-out on write vs read",
    description:
      "Design a social feed for millions of users and compare fan-out strategies.",
    expected: "system-design",
  },
  {
    topic: "Design de sistema de notificações",
    angle: "componentes e fluxo de dados",
    description:
      "Desenhe um sistema de notificações ponta a ponta com requisitos, componentes e gargalos.",
    expected: "system-design",
  },
  // architecture-patterns
  {
    topic: "Hexagonal architecture",
    angle: "ports and adapters boundaries",
    description:
      "Explain how ports and adapters keep the domain independent of the database and HTTP.",
    expected: "architecture-patterns",
  },
  {
    topic: "Microservices vs monolith",
    angle: "when to split a service",
    description:
      "Discuss the trade-offs of breaking a modular monolith into microservices.",
    expected: "architecture-patterns",
  },
  {
    topic: "SOLID",
    angle: "dependency inversion",
    description:
      "Show how depending on interfaces makes services testable and replaceable.",
    expected: "architecture-patterns",
  },
  // domain-modeling
  {
    topic: "Aggregates",
    angle: "aggregate boundaries and invariants",
    description:
      "Define an Order aggregate that protects its invariants when items change.",
    expected: "domain-modeling",
  },
  {
    topic: "Bounded contexts",
    angle: "same term, different meaning",
    description:
      "Explain how 'customer' differs between billing and support contexts in DDD.",
    expected: "domain-modeling",
  },
  // security-auth
  {
    topic: "JWT",
    angle: "token revocation",
    description: "Explain how to revoke a stateless JWT before it expires.",
    expected: "security-auth",
  },
  {
    topic: "OAuth 2.0",
    angle: "authorization code flow with PKCE",
    description:
      "Walk through the PKCE flow for a single-page app and why it replaces implicit flow.",
    expected: "security-auth",
  },
  {
    topic: "Autorização em APIs",
    angle: "checar dono do recurso",
    description:
      "Garanta que um usuário só acesse os próprios pedidos (IDOR) verificando o dono no servidor.",
    expected: "security-auth",
  },
  // observability
  {
    topic: "Distributed tracing",
    angle: "propagating trace context",
    description:
      "Explain how trace ids flow across services with OpenTelemetry.",
    expected: "observability",
  },
  {
    topic: "Structured logging",
    angle: "correlation ids",
    description:
      "Practice logging with request ids so one request can be followed across logs.",
    expected: "observability",
  },
  {
    topic: "Metrics and alerts",
    angle: "alerting on symptoms not causes",
    description:
      "Define latency and error-rate metrics and alerts that do not page for noise.",
    expected: "observability",
  },
  // performance-frontend
  {
    topic: "Core Web Vitals",
    angle: "improving LCP",
    description:
      "Diagnose a slow Largest Contentful Paint and fix it with image and font loading.",
    expected: "performance-frontend",
  },
  {
    topic: "Bundle size",
    angle: "code splitting routes",
    description:
      "Reduce JavaScript shipped on first load with dynamic imports and tree shaking.",
    expected: "performance-frontend",
  },
  // frontend-architecture
  {
    topic: "State management",
    angle: "server state vs client state",
    description:
      "Explain why TanStack Query handles server state better than a global store.",
    expected: "frontend-architecture",
  },
  {
    topic: "SSR vs CSR",
    angle: "choosing rendering per route",
    description:
      "Compare server and client rendering in Next.js for SEO and interactivity.",
    expected: "frontend-architecture",
  },
  {
    topic: "Acessibilidade",
    angle: "navegação por teclado em modais",
    description:
      "Implemente foco preso e atributos ARIA corretos em um diálogo.",
    expected: "frontend-architecture",
  },
  // mobile-development
  {
    topic: "React Native",
    angle: "bridge and native modules",
    description:
      "Explain how React Native talks to native code and when to write a native module.",
    expected: "mobile-development",
  },
  {
    topic: "Offline-first mobile app",
    angle: "syncing local data",
    description:
      "Design local storage and sync for an Android app that works without network.",
    expected: "mobile-development",
  },
  {
    topic: "Ciclo de vida no iOS",
    angle: "app em background",
    description:
      "Explique os estados do app no iOS e o que fazer ao ir para background.",
    expected: "mobile-development",
  },
  // devops-ci-cd
  {
    topic: "CI pipeline",
    angle: "caching dependencies between builds",
    description:
      "Speed up a GitHub Actions pipeline with dependency caching and parallel jobs.",
    expected: "devops-ci-cd",
  },
  {
    topic: "Blue-green deployment",
    angle: "rolling back a bad release",
    description:
      "Compare blue-green and canary deploys and how to roll back quickly.",
    expected: "devops-ci-cd",
  },
  {
    topic: "Docker",
    angle: "multi-stage builds",
    description:
      "Write a multi-stage Dockerfile that keeps the runtime image small.",
    expected: "devops-ci-cd",
  },
  // cloud-infrastructure
  {
    topic: "Kubernetes",
    angle: "pods, services and ingress",
    description:
      "Explain how traffic reaches a pod through a Service and an Ingress.",
    expected: "cloud-infrastructure",
  },
  {
    topic: "AWS Lambda",
    angle: "cold starts and limits",
    description:
      "Discuss serverless cold starts, timeouts and when Lambda costs more than containers.",
    expected: "cloud-infrastructure",
  },
  // reliability-incidents
  {
    topic: "Circuit breaker",
    angle: "failing fast on a slow dependency",
    description:
      "Protect a service from a slow downstream API with timeouts and a circuit breaker.",
    expected: "reliability-incidents",
  },
  {
    topic: "Incident response",
    angle: "blameless postmortem",
    description:
      "Walk through handling a production outage and writing the postmortem.",
    expected: "reliability-incidents",
  },
  {
    topic: "SLOs",
    angle: "error budgets",
    description:
      "Define an availability SLO and use the error budget to decide on releases.",
    expected: "reliability-incidents",
  },
  // ai-llm-engineering
  {
    topic: "RAG",
    angle: "chunking and retrieval quality",
    description:
      "Explain chunk size, embeddings and reranking for a retrieval-augmented chatbot.",
    expected: "ai-llm-engineering",
  },
  {
    topic: "LLM agents",
    angle: "tool calling loops",
    description:
      "Design an agent that calls tools safely and stops when the task is done.",
    expected: "ai-llm-engineering",
  },
  {
    topic: "Avaliação de LLM",
    angle: "evals para alucinação",
    description:
      "Monte um conjunto de evals para medir alucinações de um assistente com LLM.",
    expected: "ai-llm-engineering",
  },
  {
    topic: "Prompt engineering",
    angle: "structured outputs",
    description:
      "Use JSON schema structured outputs so the model response can be parsed reliably.",
    expected: "ai-llm-engineering",
  },
  // machine-learning
  {
    topic: "Overfitting",
    angle: "train vs validation curves",
    description:
      "Explain how to detect overfitting and fix it with regularization and more data.",
    expected: "machine-learning",
  },
  {
    topic: "Feature engineering",
    angle: "encoding categorical variables",
    description:
      "Compare one-hot and target encoding for a gradient boosting model.",
    expected: "machine-learning",
  },
  {
    topic: "Métricas de classificação",
    angle: "precision vs recall",
    description:
      "Escolha entre precisão e recall para um modelo de detecção de fraude desbalanceado.",
    expected: "machine-learning",
  },
  // product-thinking
  {
    topic: "Prioritization",
    angle: "cutting scope for a deadline",
    description:
      "Explain how you would decide what to drop from an MVP with the product manager.",
    expected: "product-thinking",
  },
  {
    topic: "Product metrics",
    angle: "measuring feature success",
    description:
      "Define the metric that shows whether a new onboarding flow worked.",
    expected: "product-thinking",
  },
  // collaboration-leadership
  {
    topic: "Code review",
    angle: "giving hard feedback",
    description:
      "Practice giving direct, kind feedback on a teammate's pull request.",
    expected: "collaboration-leadership",
  },
  {
    topic: "Mentoria",
    angle: "ajudar um dev júnior",
    description:
      "Conte como você acompanhou um desenvolvedor júnior até ele ganhar autonomia.",
    expected: "collaboration-leadership",
  },
];
