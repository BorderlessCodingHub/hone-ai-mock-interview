# App locale (EN / PT)

UI language of the logged-in app. It shares the `hone-site-locale` cookie with
the public site (`features/site-locale`), so a choice on the landing carries
into the app and back. It is **not** the interview language
(`features/interview-locale`), which is stored on the user and decides what
language the AI interviews in.

## Using it

```tsx
"use client";
import { useAppLocale } from "@/features/app-locale/app-locale-provider";

const { t, locale, setLocale } = useAppLocale();
<h1>{t.dashboard.title}</h1>;
```

`AppLocaleProvider` is mounted in `app/(app)/layout.tsx`; every page under
`(app)` can call the hook. The switcher is `AppLocaleSwitcher`
(sidebar bottom, also in the mobile drawer opened by the tab bar's "More").

## Adding strings

Copy lives in `messages/en/<ns>.ts` and `messages/pt/<ns>.ts`, combined into
`t.<ns>` by the `index.ts` files (don't edit those).

1. Add the key to `messages/en/<ns>.ts` (plain object, nest freely).
2. Add the same key to `messages/pt/<ns>.ts`. It is typed as the en shape, so
   a missing key fails `npm run check-types`, and
   `messages/messages-parity.test.ts` fails on missing / extra / empty keys.
3. Values are strings or functions (for interpolation). No arrays.

| Namespace    | Covers                                              |
| ------------ | --------------------------------------------------- |
| `common`     | Shared actions/states (Save, Cancel, Loading…)      |
| `shell`      | Sidebar, mobile drawer, tab bar                     |
| `dashboard`  | Dashboard page, stats, sessions table, tour         |
| `profile`    | Profile page (incl. interview-language selector UI) |
| `resumes`    | Resumes page and upload                             |
| `onboarding` | Onboarding flow                                     |
| `pwa`        | Install prompts inside the app                      |
| `quota`      | Session quota notices                               |
| `errors`     | User-facing error messages                          |
| `practice`   | Practice list and new-session setup                 |
| `interview`  | Interview room                                      |
| `study`      | Study page                                          |
| `feedback`   | Feedback list and detail                            |
| `review`     | Review session                                      |
| `guide`      | "How to do well" page and dashboard tips            |

Each namespace has one owner at a time; only edit your own files. Put a string
in `common` only if several screens need it.

## Interpolation and plurals

Use functions; their arguments are typed and pt must match the en signature.

```ts
// en
sessionsDone: (n: number) => (n === 1 ? "1 session" : `${n} sessions`),
greeting: (name: string) => `Welcome back, ${name}`,
// pt
sessionsDone: (n: number) => (n === 1 ? "1 sessão" : `${n} sessões`),
greeting: (name: string) => `Bem-vindo de volta, ${name}`,
```

For rich text (links, bold), split the sentence into keys
(`before`, `link`, `after`) and compose the JSX in the component.

## Dates and numbers

Never hard-code `"en-US"` / `toLocaleDateString()` without a locale. Use:

```ts
import {
  formatDate,
  formatNumber,
  formatRelativeTime,
} from "@/features/app-locale/lib/format";

formatDate(locale, session.createdAt); // Dec 9, 2026 / 9 de dez. de 2026
formatDate(locale, d, { day: "numeric", month: "short" }); // any Intl options
formatNumber(locale, 0.82, { style: "percent" });
formatRelativeTime(locale, session.createdAt); // 3 days ago / há 3 dias
```

For other `Intl` APIs use `intlLocale(locale)` from `./app-locale` ("en" / "pt-BR").

## Don't translate

- AI-generated content (interview messages, feedback text, study material).
- User data (names, resume content, job titles they typed).
- Values sent to the API (enums, ids, query params). Translate only the label
  shown for them.

## AI-generated content follows the UI language

Every request to the Hone API sends `X-Hone-Locale: en|pt` with the current
UI locale (`honeLocaleHeader` in `lib/api/client.ts`, read from the cookie at
request time; never sent to other hosts). The API returns AI text (study
material, weak-answer notes, review recaps) in that language. When the locale
changes, `useRefreshLocalizedQueries` (mounted by `AppLocaleProvider`)
refetches the queries listed in `lib/query/localized-queries.ts`; add a new
query root there if it returns AI-generated text.

## Notes

- Pure modules that tests import must use relative imports (vitest here has no
  `@/` alias).
- No flash: `(app)` screens render only after `AuthGuard` sees the client
  session (post-hydration), when the store already reads the cookie.
