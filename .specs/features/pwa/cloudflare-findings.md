# PWA — Cloudflare findings (T1 spike)

Derived from the code as shipped: `public/sw.js`, `public/_headers`, `next.config.ts` `headers()`, `service-worker-registration.tsx` and `app/manifest.ts`.

- **basePath.** On Labs the app lives under `/ai-mock-interview` (`NEXT_BASE_PATH`); locally it is `""`. Client code reads the inlined `__NEXT_ROUTER_BASEPATH`, never `NEXT_BASE_PATH` (that only exists at build time, and the manifest route still runs in the Worker).
- **Scope has no trailing slash.** The SW scope is `/ai-mock-interview`, not `/ai-mock-interview/`. Next serves the app root as `/ai-mock-interview`, which a slash-terminated scope would leave uncontrolled. The manifest `scope` and the registration use the same value.
- **`Service-Worker-Allowed`.** `sw.js` is served from `/ai-mock-interview/sw.js`, but the scope (`/ai-mock-interview`) sits above the script's directory, so the response must carry `Service-Worker-Allowed: /ai-mock-interview` (`/` locally).
- **`sw.js` is never cached.** `Cache-Control: no-cache, no-store, must-revalidate`, plus registration with `updateViaCache: "none"`, so a new worker is picked up on the next update check.
- **Manifest.** Generated at build time and served at `<basePath>/manifest.webmanifest` with `max-age=0, must-revalidate`. Icons are relative (`icons/icon-192.png`), so they resolve under the basePath; `start_url` is `<basePath>/dashboard`.
- **`_headers` is not authoritative.** With a basePath, OpenNext copies `public/` into `.open-next/assets/<basePath>/`, but Workers only reads `_headers` from the assets root. The headers in `next.config.ts` `headers()` are the source of truth: OpenNext applies them to asset responses too. `_headers` is kept (both path variants) only for setups that serve `public/` from the root.
- **Shared origin.** `labs.borderlesscoding.com` hosts other apps. The worker only handles same-origin requests inside its scope, and only deletes caches named `hone-*`. Registration code likewise only unregisters its own scope.
- **Rollback.** `public/sw-kill.js` is an emergency worker: it deletes `hone-*` caches, unregisters itself and reloads open tabs. To use it, copy its contents over `public/sw.js` (same URL, so browsers fetch it) and deploy.
