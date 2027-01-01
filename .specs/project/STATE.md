# State

**Last Updated:** 2026-12-09  
**Current Work:** LABS01-198 (mobile composer + resume after drop: draft persistence, offline banner, Connection lost + Resume, keyboard layout) — done on `LABS01-198-mobile-composer-resume`, frontend only, pending merge. Interview turn concurrency + error handling — done on `fix/interview-turn-concurrency`, pending merge (migration `20261210120000_interview_message_turn_id`; new optional env `OPENAI_TIMEOUT_MS`, `OPENAI_MAX_RETRIES`). LABS01-197 (repeat / skip / end early) — done on `LABS01-197-repeat-skip-end`, pending merge. LABS01-196 (voice answers with review) — done on `LABS01-196-voice-review`, pending merge. LABS01-194 (pinned current question card) and LABS01-195 (expandable answer editor with code blocks) — merged into `main`. Quick task 005 (snapshot resume name on interview) — automated tests passed; local migration applied. Quick task 006 (404 → dashboard + persist practice turns) — done; commit deferred. Review session recap — automated validation complete (UAT pending). Resume file preview — Validate found UI regression (`87784e9` Download-only vs spec View/PDF-tab). Resume TeX upload — automated validation complete (commits deferred).

---

## Recent Decisions (Last 60 days)

### AD-028: Described themes, three new ids and a strict enum for every theme the model returns (2027-01-01)

**Decision:** Each of the fixed themes has a one-line description (`THEME_DESCRIPTIONS`) that also says where close cases go; every prompt that asks for a theme renders it through `buildThemeRuleForPrompt()`. New ids `mobile-development`, `data-engineering`, `machine-learning` (classic ML / data science; LLM, agent and RAG work stays `ai-llm-engineering`), 27 in total; no id renamed or removed. The schemas sent to the model use `z.enum(THEMES)`: `@langchain/openai` 1.4.x sends `json_schema` with `strict: true`, so OpenAI cannot return another value; the lenient parse + `isTheme` stays as a safety net. An offline eval (`bun run eval:themes`, 77 labeled cases) measures accuracy.
**Reason:** A bare list of 24 slugs left close pairs (system design vs architecture vs distributed systems, observability vs reliability…) to guesswork, had no home for mobile, data or ML gaps, and an invented theme silently became null.
**Trade-off:** Longer prompts (~1k more input tokens per call). A strict-mode violation would now fail the call instead of dropping one theme (OpenAI guarantees it does not happen). The eval costs real tokens and runs by hand.
**Impact:** `shared/interview-themes`, the generator / evaluation / backfill prompts and schemas, PT/EN labels in `frontend/.../messages/{pt,en}/study.ts`, prompts catalog.

### AD-027: Backfill missing review item themes once per deploy in the worker (2027-01-01)

**Decision:** A BullMQ job (`review-item-theme-backfill`, own queue, concurrency 1) is queued when the worker starts, with job id `theme-backfill-{RAILWAY_DEPLOYMENT_ID}`, so every replica and restart of one deploy shares one run. It reads `theme IS NULL` items across users in batches of 25 (keyset by id), classifies each batch with one structured call to the review model (60 s timeout, model retries), keeps only `isTheme` answers, and writes with `UPDATE … WHERE theme IS NULL` (no `updatedAt` bump). At most 500 items per run; the first error logs and ends the run.
**Reason:** Items created before themes (commit 841b3c2) show only the priority on /study. Nobody needs production DB access to fix them.
**Trade-off:** Tokens are logged, not charged to users' monthly quota (system job). Items the model cannot classify stay null and are retried on the next deploy. Without `RAILWAY_DEPLOYMENT_ID` (local) it runs on every worker start.
**Impact:** `ReviewRepository.listWithoutTheme` / `setThemeIfMissing`, prompt 5 in `backend/docs/prompts-catalog.md`, optional env `RAILWAY_DEPLOYMENT_ID` (set by Railway). No migration, no frontend change.

### AD-026: Hone signs its own access token; the API verifies every JWT (2026-11-06)

**Decision:** After Borderless accepts the email and password, the Next.js server mints a Hone access token: HS256, `iss=hone-web`, `aud=hone-api`, `sub`=Borderless user id, `jti`, `exp` ≤ 24h, signed with `HONE_JWT_SECRET`. The Borderless token stays on the server. Express verifies signature, algorithm, issuer, audience and `exp`; logout revokes the `jti` in Redis until expiry. The unsigned `jwt.decode` parser is deleted. Legacy opaque tokens still resolve through Redis.
**Reason:** The API decoded JWT claims without checking the signature. Anyone could forge a token for any user id and read their resumes, or invent ids to bypass token caps and session quotas.
**Trade-off:** `HONE_JWT_SECRET` must be set to the same value on Railway (API + worker) and Cloudflare (frontend) before deploy. Every signed-in user is logged out once (old Bearer → 401 → `/login`). No per-user revoke-all.
**Impact:** Backend `HoneAccessTokenVerifier`, `RedisTokenRevocationStore`, env schema; frontend `auth.ts` mints with `jose`; `SERVER_INTERNAL_URL` / `INTERNAL_AUTH_SYNC_SECRET` no longer used by the frontend.
**Analysis:** `.specs/project/ANALYSIS-2026-11-06.md` §3.1

### AD-025: One turn at a time per session, idempotent by client turn id (2026-12-09)

**Decision:** Interview and study stream turns take a per-session Redis lock (`SET NX PX`, refreshed while held, compare-and-delete release) before reading or saving anything; a concurrent request gets 409 `turn_in_progress`. The client sends a `turnId` (UUID) per logical turn, stored on both messages of the turn (`interview_messages.turn_id`, unique per session + role): a resend replays the saved reply, a saved answer without reply is answered once, never twice. The reply, turn count (conditional on `isFinished=false AND turnCount < maxTurns`) and "finished" are written in one transaction, and a client disconnect no longer cancels the turn. SSE errors carry `{ code, message, retryable }` with user-facing copy; DB outages answer 503; streams send `: ping` every 15 s.
**Reason:** Double taps, second tabs and resends after a drop ran two turns from the same checkpoint (duplicate questions, turn count past the limit, sessions stuck unfinished, "Interview response was not saved"); every stream error looked like a generic 500; a reload mid-reply lost the reply.
**Trade-off:** The lock fails open when Redis is unreachable (the DB conditions still protect the bookkeeping). A turn whose client left still spends its tokens. Older messages (no turn id) cannot be resent safely; the actions row stays enabled for them instead.
**Impact:** Prisma migration `20261210120000_interview_message_turn_id`; stream body `turnId` (optional); messages list returns `turnId`; 409 / 503 bodies include `code`; new env `OPENAI_TIMEOUT_MS` (120000) and `OPENAI_MAX_RETRIES` (2); frontend turn gate, typed stream errors, same-turn retry and resume after reload.

### AD-024: Snapshot resume name on InterviewSession (2026-08-30)

**Decision:** Copy `Resume.name` onto `InterviewSession.resumeName` at session create. Practice history and feedback labels read `resumeName`, not the live resume row. `resumeId` stays optional with SetNull (AD-023).
**Reason:** After a CV delete, `/practice` and `/feedback` showed "Deleted resume" because they joined the resumes list by `resumeId`.
**Trade-off:** Renaming a CV later does not update labels on past interviews. Orphan sessions whose CV was already gone backfill as `"Resume"`.
**Impact:** Prisma migration `20260830140000_interview_session_resume_name`; session list/get JSON includes `resumeName`.
**Spec:** `.specs/quick/005-snapshot-resume-name/TASK.md`

### AD-023: SetNull on resume/session FKs owned by the user (2026-08-29)

**Decision:** `InterviewSession.resumeId`, `ReviewItem.sessionId`, `WeakAnswer.sessionId`, and `TopicCoverage.sessionId` are optional with `onDelete: SetNull`. Deleting a CV removes only that resume. Deleting a practice session keeps study backlog, weak answers, and coverage (`sessionId` becomes null). Messages and interview feedback still cascade with the practice session.
**Reason:** Those rows are user-owned; Cascade was wiping Study data when a CV or practice chat was deleted.
**Trade-off:** In-progress practice cannot continue after the CV is gone (stream 404). Review generation marks failed if the resume is missing.
**Impact:** Prisma migration `20260830120000_owned_fks_set_null`; API `resumeId`/`sessionId` nullable; delete copy on `/resumes` and `/feedback`.
**Spec:** `.specs/quick/004-set-null-owned-fks/TASK.md`

### AD-022: Review session recap on the report page + history (2026-08-29)

**Decision:** After the last Review Session answer, show **Evaluating your answers…** on the chat, then the existing `/report` as **results**: per-topic Went well / Work on bullets (from the **same** parallel evaluation), then priority/learned controls. Persist bullets; completed `/study` history shows **results above transcript**. No per-question feedback, no second session-level LLM, no new route. Recap copy follows session `interviewLocale`. Apply / auto-apply unchanged.
**Reason:** Tester had no final feedback and was dropped onto the priority form; evaluation today only stores status/priority; last SSE turn looks like the next question.
**Trade-off:** Overturns study-session-history “transcript-only” for outcomes; evaluation JSON grows; last-turn latency unchanged (already waiting on eval) but wait is explicit.
**Impact:** Prisma on `ReviewSessionItem`, evaluation schema/prompt, GET + SSE report, `ReviewSessionChat` / report cards / `StudySessionTranscript`.
**Spec:** `.specs/features/review-session-recap/spec.md`  
**Context:** `.specs/features/review-session-recap/context.md`  
**Design:** `.specs/features/review-session-recap/design.md`  
**Tasks:** `.specs/features/review-session-recap/tasks.md`

### AD-021: Owner-only original resume file via `GET .../file` (2026-08-29)

**Decision:** Candidates check the **original** file from `/resumes` (PDF new tab, `.tex` download). `GET /api/resumes/:id/file` returns raw bytes after Bearer + `findByIdAndUserId`. No signed R2 URLs; no `fileUrl` on JSON. Cross-user → 404 and no `storage.get`. UUID on `Resume.id` is extra, not authorization. FE fetch-with-Bearer + gesture-opened tab + `blob:` (no Express `<a href>`).
**Reason:** Tester could not open the uploaded CV; `/profile` is extracted data; `AMI-DEC-05` forbids client R2 URLs.
**Trade-off:** File traffic goes through Express (≤5 MiB); popup-safe tab dance instead of a native `<a>`; TeX is download-only (no compile).
**Impact:** New resumes route + service method; `/resumes` View control; E2E owner/cross-user/401; API doc.
**Spec:** `.specs/features/resume-file-preview/spec.md`  
**Context:** `.specs/features/resume-file-preview/context.md`

### AD-020: Resume `.tex` via pandoc-wasm GFM then existing extraction (2026-08-29)

**Decision:** Allow `.pdf` / `.tex` on `POST /api/resumes/` classified by **extension**. Convert TeX with `pandoc-wasm@1.1.0` `{ from: "latex", to: "gfm" }` in the worker (`process()`), lazy WASM singleton; same structured-output prompt; `rawText` = GFM. Drop `pdfUrl`; keep `storageKey`; add enum `sourceFormat` (`pdf` \| `tex`), backfill `pdf`. Do not expose format in the API. Single-file `.tex` only; UTF-8; no `\input` scan. Frontend `/resumes` in the same delivery. Generalized 400 copy + API doc.
**Reason:** Raw LaTeX is too noisy for extraction; PDFLoader-style loading is unnecessary for TeX; MIME for `.tex` is unreliable in browsers.
**Trade-off:** `\input` / moderncv may extract incompletely; GPL `pandoc-wasm` on the backend; first TeX job pays WASM init; Latin-1 CVs may mojibake.
**Impact:** Prisma migration, `ResumeService` dispatch, new `texToMarkdown` next to `extractPdfText`, FE picker, E2E/docs strings.
**Spec:** `.specs/features/resume-tex-upload/spec.md`

### AD-019: Session create quota via sliding window log (2026-08-19)

**Decision:** Cap **new session starts** at 3 Practice (`InterviewSession`) and 3 Study (`ReviewSession`) per rolling 4h, independent buckets, all authenticated users. Consume on create; resume does not count; delete does not refund; empty sessions count. Algorithm is sliding window log (slots free one-by-one 4h after each create). Persistent create log, not live session rows. Dedicated `GET /api/session-quota`. Minimal English start UX on `/practice`, `/practice/new`, `/study`. Env defaults 3/3/4h. Keep `aiRateLimiter` and monthly token cap unchanged. No backfill at deploy. **No purge/cron** — expired log rows stay; queries ignore them (current usage does not justify worker complexity).
**Reason:** Request limiter caps turns/STT, not conversations started; product needs a visible, honest “3 every 4 hours” without midnight double-quota.
**Trade-off:** After bursting 3, first slot waits ~4h (stricter than token bucket, which would allow up to 6 in 4h). Quota UI is English-only. First 4h after ship ignores older sessions.
**Impact:** New full-stack feature `session-create-quota`; new error/GET contract; FE start controls.
**Spec:** `.specs/features/session-create-quota/spec.md`

### AD-018: Auto-start review session stream on empty Study chat (2026-08-04)

**Decision:** When `ReviewSessionChat` loads an `in_progress` session with empty local messages, auto-call `sendTurn(undefined)` once per session mount (same kickoff as the welcome CTA). Welcome button remains as fallback.
**Reason:** Mirror practice auto-start; remove second click on `/study` review sessions.
**Trade-off:** Resume of in_progress with empty local message state also auto-starts (matches prior CTA behavior; no turn hydration yet).
**Impact:** FE only — `review-session-chat.tsx`.
**Branch:** `refact/frontend/study`

### AD-016: Practice soft coverage (topic+angle), not hard exclude (2026-08-02)

**Decision:** Practice interviews get **balanced soft coverage**: async post-interview LLM extracts ≤8 free-text `{topic, angle}` rows (append-only, retain last ~100/user); next session injects ≤12 coverage + ≤8 active review topics once into the interviewer system prompt. Weak = active review backlog (mastery on `/study`); strong/covered = lower priority, different angle if revisited. Soft prompt only — no hard exclude, regenerate, angle enum, transcript dump, or Study CTA in MVP.
**Reason:** Cross-session repetition is massante; full history in prompt is too expensive; hard novelty exhausts the CV and blurs Practice vs Study.
**Trade-off:** Soft guidance can still occasionally echo; no candidate-facing coverage UI/status in MVP.
**Impact:** New backend feature `interview-soft-coverage` (table + BullMQ job + interviewer prompt); finish path enqueues alongside review/weak-answer jobs.
**Spec:** `backend/.specs/features/interview-soft-coverage/spec.md`  
**Context:** `backend/.specs/features/interview-soft-coverage/context.md`

### AD-015: Study Session History on `/practice`-like `/study` shell (2026-07-28)

**Decision:** Persist completed Review Session history in a `/study` sidebar (topics + date + badge); click opens read-only Q&A via `/study?sessionId=`; open sessions stay on resume banner. Single `GET /api/review-sessions` with status + page/limit=10; expose `turns` on `GET /:id`. No report/outcomes in MVP transcript.
**Reason:** Parent Study Hub deferred history; candidates need durable recall like interview practice history.
**Trade-off:** Requires backend list + turns exposure before FE; `/study` layout restructure; banner migrates off storage-only.
**Impact:** New feature specs under `frontend/.specs/features/study-session-history/`; extends review-sessions API; reshapes Study hub UI.
**Spec:** `frontend/.specs/features/study-session-history/spec.md`  
**Context:** `frontend/.specs/features/study-session-history/context.md`

### AD-014: Decode Borderless Bearer without signature verify (2026-07-23)

**Decision:** Remove `BORDERLESS_JWT_SECRET`. Express accepts Borderless Bearer tokens that are either JWTs (`jwt.decode` + `exp` + identity claims) or **opaque** strings registered at login into Redis via `POST /internal/borderless-sessions` (Next.js → Express, protected by `INTERNAL_AUTH_SYNC_SECRET`). Then upserts local `User` by `externalId`.
**Reason:** Borderless confirmed they do not share a JWT secret; real `accessToken` values are opaque (not JWT). Contract is `POST /api/auth/signin` → use `accessToken` as Bearer; no introspect/`me` endpoint.
**Trade-off:** Tokens are not cryptographically authenticated by this API until Borderless documents introspect/`me`.  
**Impact:** `BorderlessAccessTokenParser`, env schema, test helpers.  
**Spec:** `.specs/features/borderless-better-auth/`

### AD-013: Borderless Bearer + better-auth on Next (2026-07-23)

**Decision:** Replace local JWT auth with better-auth on Next.js that calls Borderless `POST /api/auth/signin`. Express accepts only Borderless `accessToken` as Bearer; local `User` upserted by `externalId` (Int FKs preserved). Remove local signup/login/refresh/password-reset. Login-only UI.  
**Reason:** Single identity source (Borderless); product is a Borderless Coding surface.  
**Trade-off:** No in-app signup/reset until Borderless documents them; no refresh — expiry forces re-login; overturns “avoid migrating auth” spirit of AD-009 while keeping Int FKs.  
**Impact:** FE better-auth + credentials plugin; BE decode-only Bearer parser + user sync; Prisma `externalId`, nullable `password`, drop `RefreshToken`.  
**Spec:** `.specs/features/borderless-better-auth/spec.md`  
**Context:** `.specs/features/borderless-better-auth/context.md`

### AD-012: Interview speech-to-text via AssemblyAI batch + port (2026-07-21)

**Decision:** Mic on Practice + Review session composers; record ≤1 min → confirm Transcribe → `POST /api/transcribe` (Bearer + AI rate limit by userId) → append text to draft. Language detection only (`pt`/`en`). Sync poll in API (1.5s / 60s). AssemblyAI isolated behind `ISpeechToText` (or equivalent) port + adapter + factory.  
**Reason:** Closer to real interview answers; keep FE free of provider secrets; swap provider later without route/contract churn.  
**Trade-off:** Request held open during poll (acceptable for ≤1 min audio); no streaming partials; local EN/PT STT strings only (not full app i18n).  
**Impact:** New backend module/route, env `ASSEMBLYAI_API_KEY`, FE MediaRecorder UX on shared composer.  
**Spec:** `.specs/features/interview-speech-to-text/spec.md`  
**Context:** `.specs/features/interview-speech-to-text/context.md`

### AD-011: Async review items via BullMQ (same worker) (2026-07-09)

**Decision:** Final interview turn finishes conversation (`isFinished`) and enqueues review-item extraction on a dedicated BullMQ queue processed by existing `src/worker.ts`; session exposes `reviewGenerationStatus` (`idle|pending|ready|failed`). Overturns sync generate-then-finish and prior `ICF-DEC-01` limbo behavior.  
**Reason:** Last-turn latency, limbo sessions on LLM failure, align with resume async pattern for production.  
**Trade-off:** Eventual consistency for review list; FE must poll/handle pending; slightly more surface area (status + queue).  
**Impact:** `InterviewStreamService` finish path, Prisma session columns, new queue + worker handler, session API + SSE meta, FE poll + retry endpoint.  
**Spec:** `.specs/features/async-review-items-generation/spec.md`  
**Design:** `.specs/features/async-review-items-generation/design.md`

### AD-010: Interview locale preference on User + body enum for prompts (2026-07-09)

**Decision:** `User.interviewLocale` (`en` | `pt`, nullable) for preference; create/stream require allowlisted `interviewLocale`; const map builds end-of-system-prompt language block; session column stores completion locale for metrics.  
**Reason:** Avoid prompt injection from free-text language; avoid per-turn User reads; keep UI i18n separate later.  
**Trade-off:** FE must always send locale on create/stream; mid-session change relies on next request body, not DB.  
**Impact:** Auth payload, new PATCH endpoint, Prisma on User + InterviewSession + ReviewSession, five prompt builders, FE selector on `/practice` and `/study`.  
**Spec:** `.specs/features/interview-locale/spec.md`

### AD-009: Use existing `Int` user IDs (not UUID) for FK columns (2026-05-27)

**Decision:** Aligns with current Prisma `User` model; avoids migration of auth layer.  
**Reason:** Brownfield auth.  
**Trade-off:** Entity PKs remain UUID; user FKs stay Int.  
**Impact:** All interview/resume FKs use Int `userId`.

### AD-008: Resume/session/message/review entity IDs use UUID (2026-05-27)

**Decision:** UUID PKs for interview domain entities.  
**Reason:** Matches LangGraph `thread_id` requirement.  
**Trade-off:** Mixed Int/UUID ID strategy.  
**Impact:** Session ids are UUID strings in API paths.

---

## Active Blockers

_None_

---

## Lessons Learned

### L-007: Raw `<a href="/...">` ignores Next.js `basePath` (2026-08-29)

**Context:** Labs serves the app under `/ai-mock-interview`. "Go to Resumes" on `/practice` used a native `<a href="/resumes">`.
**Problem:** Next.js `Link` prefixes `basePath`; native anchors do not, so production navigated to `labs.borderlesscoding.com/resumes` (404).
**Solution:** Use `next/link` for in-app routes. Audit remaining raw `/resumes` anchors (profile empty state).
**Prevents:** In-app CTAs 404ing when `NEXT_BASE_PATH` is set.

### L-006: ISC-21 soft-hint load every turn (2026-08-02)

**Context:** Spec ISC-21 said inject soft coverage once per session into graph/checkpoint.  
**Problem:** Approved design intentionally loads soft hints every `streamTurn` (same as résumé) to avoid LangGraph empty-array overwrite of checkpointed state.  
**Solution:** Implemented per design; marked SPEC_DEVIATION on ISC-21 in feature `spec.md`.  
**Prevents:** Reverting to once-only load and regressing prompt emptiness mid-session.

### L-005: Parallel Execute agents racing git commit (2026-07-21)

**Context:** Interview STT Phase 2 launched T3–T8 in parallel with each agent committing.  
**Problem:** Contaminated atomic commits (T4+T7, T8+T6); hook/type races.  
**Solution:** Orchestrator serializes commits (or defer end-of-feature commit); agents implement+verify only.  
**Prevents:** Mixed task commits during parallel Execute.

### L-004: Parallel Execute without per-task commits still needs shared factory first (2026-07-10)

**Context:** T7 and T8 both needed `makeReviewGenerationService`.  
**Problem:** Parallel agents would race creating the same factory file.  
**Solution:** Orchestrator created the shared factory before launching T7/T8.  
**Prevents:** Duplicate/conflicting factory files during parallel HTTP+worker work.

### L-003: Required body fields break unrelated E2E helpers (2026-07-09)

**Context:** Validation after interview-locale made `interviewLocale` required on interview create/stream.  
**Problem:** `rate-limit-redis` and `token-usage` E2E still sent old payloads → 422 instead of 201.  
**Solution:** Added `interviewLocale: "en"` to create/stream bodies in those suites; grepped remaining E2E helpers.  
**Prevents:** “Feature E2E green, full suite red” after schema tightenings.

### L-001: Required Prisma fields break check-types before callers exist (2026-07-09)

**Context:** T1 added required `interviewLocale` on session models.  
**Problem:** `bun run check-types` failed across repos/fixtures before T6/T11 could wire params.  
**Solution:** Temporary `@default(en)` + create stubs, then replace with real params in T6/T11.  
**Prevents:** Blocking foundation commits on downstream call-site updates; plan stub→wire when schema gates include full tsc.

### L-002: Parallel subagents race git staging (2026-07-09)

**Context:** Multiple agents committing concurrently on the same branch.  
**Problem:** Accidental inclusion of unrelated WIP in commits; Soft-resets needed.  
**Solution:** Each agent stages only its file list; orchestrator serializes commits when paths overlap. User may also defer all commits to end of Execute.  
**Prevents:** Contaminated atomic commits during parallel Execute.

---

## Quick Tasks Completed

| # | Description | Date | Commit | Status |
| --- | ---------- | ---- | ------ | ------ |
| LABS01-246 | Study sessions evaluate each item as soon as its last question is answered: the evaluation runs in the background (in-process, outside the turn lock) while the next question streams, and is stored only if the item has none yet (`saveSuggestionsIfMissing`). At the end the stream waits only for evaluations still running here and evaluates the items without a stored result (the last item, a failed run or one lost to a restart). Same evaluator input, suggestion shape, SSE events and `pending_review` transition; no migration. Limit: a background run uses the locale of the turn that finished the item. | 2026-12-11 | feat/review-per-item-evaluation | Done (pending merge) |
| LABS01-247 (backend) | Study sessions accept the interview actions on `POST /review-sessions/:id/stream`: `action` `answer` (default) / `repeat` / `skip` / `end`, plus an optional `turnId` (UUID). Repeat resends the pending question with no model call and is not a question; skip marks the item `skipped` (never evaluated nor applied) and moves on; end sets `endedEarly` and evaluates only items with at least one answer. Nothing answered (all skipped, or ended before any answer) → session goes straight to `completed`. Turns carry `kind` and `turnId` in the item turns JSON; a resent `turnId` is never stored twice (resume, final report replay, or 409 `turn_superseded`). GET / list / stream report expose `endedEarly`, turn `kind` / `turnId`, item `skipped` / `answered`; apply takes only answered, non-skipped items. Migration `20261211130000_review_session_skip_ended_early`. Frontend pending. | 2026-12-11 | feat/review-session-actions-backend | Done (pending merge) |
| session-quota-notice | Session-quota notice redesign (SCQ-19..23 UX): the bare "N of M sessions remaining" line becomes `SessionQuotaNotice` on `/practice`, `/practice/new` and the `/study` selection bar — while there is room, slot dots + "2 of 3 sessions left" ("Last session for now" on the last one); at the limit a calm jade card above the disabled Start (hourglass, "You've used all 3 practice sessions", live "Next one in 32m" ticking per minute and per second under 10 min, "Sessions free up one at a time, counted from when each one started", and "Continue your interview / review" when one is in progress, since resuming never uses a slot); at zero the quota is refetched so Start returns on its own; Start gets `aria-describedby` to the notice, a polite live region announces only state changes, motion only under `motion-safe`. Limits from the API; the window is not in the API, so the copy never says "4 hours". Pure helpers + tests in `features/session-quota/lib` | 2026-12-09 | — | ✅ Done (unit tests; Playwright screenshots with mocked API on iPhone 15 WebKit and desktop Chromium) |
| LABS01-198 | Mobile composer + resume after drop: the interview and study composers keep the unsent answer in localStorage (`hone:draft:v1:<interview|review>:<userId>:<sessionId>`, versioned JSON with `turnId` while sending; debounced 300 ms, flushed on `pagehide` / hidden / offline; 7-day TTL, 20 drafts max, size guard, quota / private-mode tolerant) and restore it on open with a quiet "Draft restored · Discard" note; a sent answer is only cleared once the server confirms its turn ([DONE] or a replayed / recovered reply), also on discard via Skip / End, a finished session and logout (not on a 401); the study chat now gives back answers the server never kept; offline: slim `role=status` banner "You're offline. Your draft is saved.", typing open, Send / actions / auto-start held with the reason in the hint; a reply that cannot be recovered (retry failed, 75 s without tokens or heartbeats, own turn never replied) shows an inline "Connection lost" note with Resume (same turnId) instead of endless typing, auto-resumed on `online` / tab visible; iOS keyboard fix (shell `min-height` blocked the `--app-height` pin) and, while typing with the keyboard up, the top bar folds, the pinned question shrinks to one line and the field caps at 28% of the visible height; copy en / pt | 2026-12-09 | — | ✅ Done (unit tests; Playwright sanity with mocked API on iPhone 15 WebKit, Pixel 7 Chromium, desktop Chromium; full browser UAT pending) |
| turn-concurrency | Interview turn concurrency + errors: per-session turn lock (409 `turn_in_progress`), idempotent turns by `turnId` (replay / answer-once), atomic abort-safe bookkeeping (reply + conditional turn count + finish in one transaction; disconnects no longer cancel the turn), 503 for DB outages, safe SSE error payloads, rate limiter passes on store errors, OpenAI timeout / retries, SSE heartbeats; frontend single in-flight guard, typed stream errors, one same-turn retry after a drop, resync after every turn, resume after reload | 2026-12-09 | — | ✅ Done (unit tests; browser video with mocked API, iPhone WebKit + desktop Chromium) |
| LABS01-197 | Repeat / skip / end early: a slim row above the composer card with Repeat (interviewer restates the question; not a turn; the draft stays), Skip (counts as a turn; asks first only when it would discard a typed draft) and End interview (always confirmed in a focus-trapped sheet / dialog; Esc cancels); disabled while the AI replies, while a voice answer waits and once finished; the stream sends `{ action, interviewLocale }` (answers unchanged); action turns render as small centered system notes by `kind`, never their marker content; the pinned question follows the restated / next question; ended sessions show "Ended early · N of M questions", an Ended early badge in the practice, dashboard and feedback lists and the review, plus a skipped-questions count; copy in en / pt | 2026-12-09 | — | ✅ Done (unit tests; browser UAT pending) |
| LABS01-196 | Voice answers with review: a transcript never goes straight into the draft — it waits in a panel above the composer with Use (inserted at the caret or at the end, with spacing; a caret in a code block puts it after the block, closing an open one), Edit (editable text, Ctrl/⌘+Enter uses), Re-record and Discard (Esc); transcription errors (network, empty audio/transcript) show inline with Retry (clip kept) or Re-record / Dismiss and never touch the draft; typing stays open while recording, transcribing and reviewing; Send is held (with a hint) while audio or a transcript waits for a decision; same flow in the study review chat | 2026-12-09 | — | ✅ Done (unit tests; browser UAT pending) |
| LABS01-194 | Pinned "Current question" card above the interview chat (collapsed ~3 lines, Show more); opens on the last paragraph with `?` (start of a trailing run of question paragraphs), so feedback and rhetorical `?` before it are skipped; no `?` → last paragraph. Limit: heuristic on rendered markdown — definitive fix is the backend sending the question separately | 2026-12-08 | — | ✅ Done (unit tests; browser UAT pending) |
| LABS01-195 | Answer editor: one field mixes prose and fenced code — `</>` inserts a code block at the caret (or fences the selection); inside a block Tab/Shift+Tab indent, Enter keeps indent, Esc then Tab leaves; Enter sends one-line answers (on touch screens Return always adds a line), otherwise Ctrl/⌘+Enter or Send; auto-grows to 40% of the viewport and expands to the full chat pane (pinned question stays); answer sent as markdown and code rendered in chat, review, feedback and weak answers; pinned question ignores `?` in code; rejected sends give the draft back | 2026-12-08 | — | ✅ Done (unit tests; browser UAT pending) |
| 006 | 404 CTA → `/dashboard`; persist practice turn count in localStorage | 2026-08-30 | — | ✅ Done (commit deferred; `/practice` UAT login-blocked) |
| 005 | Snapshot CV name on interview session so resume delete does not relabel history | 2026-08-30 | 4d7d285 / 1a8e26f | ✅ Done |
| 004 | SetNull owned FKs: resume delete and practice delete keep study data | 2026-08-29 | — | ✅ Done (commit deferred; browser UAT login-blocked) |
| 003 | Practice tester v1: resumes `Link` + send label + compact feedback | 2026-08-29 | — | ✅ Done (UAT login-blocked) |

---

## Deferred Ideas

- [ ] Link `/resumes` → `/profile` for extracted summary — Captured during: resume-file-preview (user chose original file only)
- [ ] `/resumes/[id]` or in-list PDF iframe/sheet — Captured during: resume-file-preview
- [ ] Signed R2 GET for file preview — Captured during: resume-file-preview (rejected: AMI-DEC-05)
- [ ] Next.js BFF file proxy for same-origin `<a target="_blank">` — Captured during: resume-file-preview
- [ ] Compile `.tex` to PDF for visual preview — Captured during: resume-file-preview (blocked by resume-tex-upload)
- [ ] Multi-file LaTeX / zip / Overleaf `\input` resolution — Captured during: resume-tex-upload (grill Q2 = single file)
- [ ] `.latex` extension — Captured during: resume-tex-upload
- [ ] Expose `sourceFormat` on resume preview/detail — Captured during: resume-tex-upload (grill Q13 = no)
- [ ] Latin-1 / `inputenc` detection for `.tex` — Captured during: resume-tex-upload
- [ ] Native `pandoc` binary in Docker if Bun+WASI fails — Captured during: resume-tex-upload (contingency, not MVP)
- [ ] Mutex for `pandoc-wasm` if resume worker concurrency > 1 — Captured during: resume-tex-upload
- [ ] Extraction prompt line about leftover LaTeX commands — Captured during: resume-tex-upload (grill Q15 = unchanged prompt)
- [ ] Profile empty-state "Go to Resumes" still uses raw `<a href="/resumes">` (same `basePath` bug as practice) — Captured during: 003-practice-tester-feedback
- [ ] Normal-interview topic diversity via angles on review_items (fulfilled by review-item-angles) — Captured during: review-items-learned-status / review-item-angles
- [ ] App-wide UI i18n (`appLocale` or similar) — Captured during: interview-locale
- [ ] DB table for editable language prompt instructions — Captured during: interview-locale
- [ ] Analytics dashboard for EN vs PT session counts — Captured during: interview-locale
- [ ] Resume reprocessing endpoint (re-queue failed/processing jobs)
- [ ] Webhook or push notification when resume processing completes
- [ ] Webhook or push when review generation completes — Captured during: async-review-items-generation
- [ ] Export interview transcript as PDF
- [ ] Bull Board / admin UI for queue ops — Captured during: async-review-items-generation
- [ ] Persist STT audio/transcripts; use language_code to suggest interviewLocale; streaming STT; auto-send after transcribe — Captured during: interview-speech-to-text
- [ ] Hard exclude / regenerate / embeddings / UI modes / Study CTA for practice coverage — Captured during: interview-soft-coverage (soft MVP first; replaces prior hard `topic_coverage` exclude idea from review-items-learned-status)
- [ ] Expose the quota window (and the oldest slot's age) in `GET /api/session-quota` so the notice can say "4 hours after each one started" and hint when the next slot frees up before the last one is used — Captured during: session-quota-notice
- [ ] PT copy for session-quota UX (`interviewLocale`) — Captured during: session-create-quota (grill Q12 = English MVP)
- [ ] Token bucket recovery (~1 slot / 80 min after binge) — Captured during: session-create-quota (rejected: would allow up to 6 in 4h)
- [ ] Backfill quota log from existing session `createdAt` at deploy — Captured during: session-create-quota
- [ ] Daily (or other) purge job for `session_quota_events` older than the window — Captured during: session-create-quota (removed from MVP; table growth acceptable at current usage)
- [ ] Per-question feedback during Review Session Q&A — Captured during: review-session-recap (grill: final recap only)
- [ ] Session-level closing LLM after parallel evaluation — Captured during: review-session-recap (rejected: wait/cost; derived header only)

---

## Todos

- [x] feat(study): auto-start review session on empty chat (`refact/frontend/study`)
- [x] Grill-me + Specify interview-soft-coverage → `spec.md` + `context.md` (2026-08-02)
- [x] Design phase for interview-soft-coverage (`design.md`) — approved
- [x] Tasks breakdown for interview-soft-coverage (`tasks.md`) — approved via Execute
- [x] Execute T1–T11 interview-soft-coverage (commits deferred) (2026-08-02)
- [x] Grill-me + Specify study-session-history → `spec.md` + `context.md` (2026-07-28)
- [x] Design phase for study-session-history (`design.md`) — approved
- [x] Tasks breakdown for study-session-history (`tasks.md`) — draft, awaiting approval
- [x] Execute study-session-history (T1–T14) — implemented; commit deferred by user; no commits made
- [ ] Interactive UAT for study-session-history (history sidebar, transcript, Load more, banner via API)
- [ ] Commit study-session-history (deferred — user requested no commits)
- [x] Grill-me + Specify interview-speech-to-text → `spec.md` + `context.md`
- [x] Design phase for interview-speech-to-text (`design.md`) — approved
- [x] Tasks breakdown for interview-speech-to-text (`tasks.md`) — draft, awaiting approval
- [x] Execute interview-speech-to-text (T1–T10) — implemented; E2E blocked (Docker Desktop not running); commit deferred
- [x] Verify T3 AssemblyAI adapter (`infrastructure/speech-to-text`) — lint/types/3 unit tests green (2026-07-21)
- [ ] Run transcribe E2E with Docker Desktop + optional live AssemblyAI smoke
- [ ] Interactive UAT for interview-speech-to-text (Practice + Review mic flow)
- [x] Discuss gray areas for async-review-items-generation → `context.md`
- [x] Design phase for async-review-items-generation (`design.md`) — approved
- [x] Tasks breakdown for async-review-items-generation (`tasks.md`)
- [x] Execute async-review-items-generation (T1–T11) — implemented; user will commit
- [x] Feature-level automated validation (2026-07-10) — unit/integration/e2e + FE types/build green
- [ ] Interactive UAT for async-review-items-generation (pending/ready/failed UX)
- [ ] Commit async-review-items-generation (deferred by user request)
- [x] Design phase for interview-locale (`design.md`)
- [x] Tasks breakdown for interview-locale (`tasks.md`)
- [x] Execute interview-locale (T1–T18)
- [x] Feature-level validation (2026-07-09)
- [x] Fix collateral E2E: rate-limit-redis + token-usage send `interviewLocale`
- [x] Align spec.md acceptance text 400 → 422 (design already documents)
- [x] Delete leftover `.tmp-wip-*` prompt scratch folders
- [x] Specify resume-file-preview → `spec.md` + `context.md` (2026-08-29)
- [x] Spec approved; Design skipped; Tasks drafted (`tasks.md` T1–T6) (2026-08-29)
- [x] Execute resume-file-preview T1–T6 (2026-08-29) — headers helper, getFile, GET /:id/file E2E, API docs, getResumeFile, View on `/resumes`
- [x] Commit resume-file-preview T1–T6 (2026-08-29)
- [x] Feature-level automated validation for resume-file-preview (2026-08-29) — backend lint/types/unit (564)/resumes e2e (22) green; FE feature ESLint clean; project `check-types` still red on unrelated `*.test.ts`
- [ ] Fix resume-file-preview UI: restore View + PDF `blob:` tab (`87784e9` replaced T6 with download-only; RFP-10/11/13)
- [ ] Interactive UAT for resume-file-preview (View PDF, fail network, `.tex` download) — agent blocked at `/login` (Borderless)
- [x] Discuss + Specify review-session-recap → `spec.md` + `context.md` (2026-08-29)
- [x] Design phase for review-session-recap (`design.md`) — approved (2026-08-29)
- [x] Tasks breakdown for review-session-recap (`tasks.md`) — approved via Execute
- [x] Execute review-session-recap T1–T18 (2026-08-29) — implemented; commits deferred (L-005; user git rule: no commit unless asked)
- [x] Feature-level automated validation for review-session-recap (2026-08-29) — backend lint/types/unit (575)/pandoc-wasm (1)/integration (83)/e2e (134) green; FE recap files ESLint clean except known `react-hooks/refs` in `review-session-chat.tsx`; `next build` TypeScript green; project `check-types` still red on unrelated `*.test.ts` vitest imports
- [ ] Apply local Prisma migration `20260829120000_add_review_session_item_recap` before live UAT (`prisma migrate status` shows it pending on `hackathon2026`)
- [ ] Interactive UAT for review-session-recap (evaluating wait, report recap, history results) — agent blocked at `/login` (Borderless)
- [ ] Commit review-session-recap (deferred — user requested no commits)
- [x] Grill-me + Specify resume-tex-upload → `spec.md` (2026-08-29)
- [x] Design phase for resume-tex-upload (`design.md`) — approved
- [x] Tasks breakdown for resume-tex-upload (`tasks.md`) — approved via Execute
- [x] Execute resume-tex-upload T1–T8 (2026-08-29) — implemented; commits deferred (L-005; user git rule: no commit unless asked)
- [x] Feature-level automated validation for resume-tex-upload (2026-08-29) — backend lint/types/unit (552)/pandoc-wasm (1)/integration (81)/e2e (126) green; FE feature files type-clean (project `check-types` still red on unrelated `*.test.ts` vitest imports)
- [ ] Interactive UAT for resume-tex-upload (`/resumes`: `.tex` upload, `.txt` reject, PDF success) — agent blocked at `/login` (Borderless)
- [ ] Commit resume-tex-upload (deferred — user requested no commits)
- [x] Grill-me + Specify session-create-quota → `spec.md` (2026-08-19)
- [x] Design phase for session-create-quota (`design.md`) — draft used as Tasks input
- [x] Tasks breakdown for session-create-quota (`tasks.md`) — approved via Execute
- [x] Execute session-create-quota T1–T18 (2026-08-19) — implemented; commits deferred (L-005: orchestrator serializes; user git rule: no commit unless asked)
- [x] Feature-level automated validation for session-create-quota (2026-08-19) — backend lint/types/unit/integration/e2e green; FE feature files lint clean + Next build green
- [ ] Commit session-create-quota (deferred — user did not request commits)
- [ ] Interactive UAT for session-create-quota (Start disabled + countdown on `/practice`, `/practice/new`, `/study`)

---

## Open Questions (resolved)

| ID | Question | Status |
|----|----------|--------|
| OQ-01 | Default interview language (PT-BR vs EN)? | **Resolved** — user preference `interviewLocale`; browser bootstrap; non-EN/PT → `en` |
| OQ-02 | Review item similarity threshold for deduplication | Open — propose 0.85 cosine in Design (unrelated feature) |
| OQ-03 | Client payload for `POST .../stream` (message text field name) | Open historically; current API uses `{ content }` / `{ answer }` |

---

## Preferences

- Grill-me used for disambiguation before Specify on interview-locale, interview-speech-to-text, interview-soft-coverage, session-create-quota, resume-tex-upload, and review-session-recap
- Spec-driven Specify used for resume-file-preview after in-chat UX + ownership discussion (2026-08-29)
- Spec-driven Specify used for async-review-items-generation (architecture pre-aligned in chat)
- Prefer single end-of-feature commit over per-task commits when requested
- External providers must stay behind ports/adapters (R2, mailer, LLM generators, STT)
- Lightweight verify/validate tasks are fine on faster/cheaper models
- Frontend `bun run lint` currently fails on pre-existing `react-hooks/refs` in `interview-chat.tsx` / `review-session-chat.tsx`; `bun run check-types` fails on untracked `*.test.ts` that import `vitest` (no FE test runner). Session-quota validation used targeted ESLint on feature files + `next build` instead.
