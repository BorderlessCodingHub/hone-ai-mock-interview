/**
 * Unsent answers kept in localStorage, so a draft survives iOS discarding
 * the tab, an app switch or a reload. One entry per user + chat:
 *
 *   hone:draft:v1:<scope>:<userId>:<sessionId>
 *   → {"v":1,"text":"…","updatedAt":1733750000000,"turnId":"…"}
 *
 * `turnId` is set while the text is on its way to the server: the entry is
 * only removed once the server confirmed that turn (its reply arrived), so
 * a send that never made it still has its text on the next visit.
 *
 * Pure: the storage and the clock are passed in (tests use a Map).
 */

export const DRAFT_KEY_PREFIX = "hone:draft:";
const DRAFT_VERSION = 1;
const VERSIONED_PREFIX = `${DRAFT_KEY_PREFIX}v${DRAFT_VERSION}:`;

/** Drafts older than this are dropped (and cleaned up). */
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** At most this many drafts are kept; the oldest go first. */
export const MAX_STORED_DRAFTS = 20;
/** Longer answers are not saved (the last saved version stays). */
export const MAX_DRAFT_LENGTH = 50_000;
/** Typing is saved this long after the last keystroke. */
export const DRAFT_SAVE_DELAY_MS = 300;

/** The interview chat, or the study review-session chat. */
export type DraftScope = "interview" | "review";

export type DraftKeyInput = {
  scope: DraftScope;
  userId: string;
  sessionId: string;
};

export type StoredDraft = {
  text: string;
  updatedAt: number;
  /** The turn this text was sent as, until the server confirms it. */
  turnId?: string;
};

/** The part of `Storage` the drafts use. */
export type DraftStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "key" | "length"
>;

export function buildDraftKey({ scope, userId, sessionId }: DraftKeyInput): string {
  return `${VERSIONED_PREFIX}${scope}:${encodeURIComponent(userId)}:${encodeURIComponent(sessionId)}`;
}

/** localStorage, or null where it is unavailable (SSR, blocked storage). */
export function getBrowserDraftStorage(): DraftStorage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    // Reading `localStorage` throws when the browser blocks site data.
    return null;
  }
}

/** Parses an entry; null for anything that is not a valid v1 draft. */
export function parseStoredDraft(raw: string | null): StoredDraft | null {
  if (raw == null) return null;
  try {
    const data = JSON.parse(raw) as unknown;
    if (typeof data !== "object" || data === null) return null;
    const { v, text, updatedAt, turnId } = data as Record<string, unknown>;
    if (v !== DRAFT_VERSION) return null;
    if (typeof text !== "string" || typeof updatedAt !== "number") return null;
    if (!Number.isFinite(updatedAt)) return null;
    return {
      text,
      updatedAt,
      ...(typeof turnId === "string" && turnId ? { turnId } : {}),
    };
  } catch {
    return null;
  }
}

function isExpired(draft: StoredDraft, now: number): boolean {
  return now - draft.updatedAt > DRAFT_TTL_MS;
}

function safeRemove(storage: DraftStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Nothing to do: the entry stays until the next cleanup.
  }
}

/** The stored draft, or null; corrupted and expired entries are removed. */
export function readDraft(
  storage: DraftStorage,
  key: string,
  now: number,
): StoredDraft | null {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (raw == null) return null;
  const draft = parseStoredDraft(raw);
  if (!draft || isExpired(draft, now) || !draft.text.trim()) {
    safeRemove(storage, key);
    return null;
  }
  return draft;
}

export function removeDraft(storage: DraftStorage, key: string): void {
  safeRemove(storage, key);
}

function listDraftKeys(storage: DraftStorage): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(DRAFT_KEY_PREFIX)) keys.push(key);
    }
  } catch {
    // Storage unavailable: nothing to list.
  }
  return keys;
}

/**
 * Removes expired, corrupted and older-version drafts, then the oldest
 * ones beyond `maxEntries`. Returns how many entries were removed.
 */
export function pruneDrafts(
  storage: DraftStorage,
  now: number,
  maxEntries = MAX_STORED_DRAFTS,
): number {
  const kept: { key: string; updatedAt: number }[] = [];
  let removed = 0;

  for (const key of listDraftKeys(storage)) {
    let raw: string | null;
    try {
      raw = storage.getItem(key);
    } catch {
      continue;
    }
    const draft = key.startsWith(VERSIONED_PREFIX) ? parseStoredDraft(raw) : null;
    if (!draft || isExpired(draft, now)) {
      safeRemove(storage, key);
      removed += 1;
      continue;
    }
    kept.push({ key, updatedAt: draft.updatedAt });
  }

  kept.sort((a, b) => b.updatedAt - a.updatedAt);
  for (const { key } of kept.slice(Math.max(0, maxEntries))) {
    safeRemove(storage, key);
    removed += 1;
  }
  return removed;
}

/**
 * Saves a draft; blank text removes it. Returns whether it was stored. A
 * quota error triggers one cleanup and a retry; private modes that refuse
 * every write simply keep nothing.
 */
export function writeDraft(
  storage: DraftStorage,
  key: string,
  draft: StoredDraft,
): boolean {
  if (!draft.text.trim()) {
    safeRemove(storage, key);
    return true;
  }
  if (draft.text.length > MAX_DRAFT_LENGTH) return false;

  const raw = JSON.stringify({
    v: DRAFT_VERSION,
    text: draft.text,
    updatedAt: draft.updatedAt,
    ...(draft.turnId ? { turnId: draft.turnId } : {}),
  });
  try {
    storage.setItem(key, raw);
    return true;
  } catch {
    // Most likely the quota: make room (keeping this draft) and retry once.
    pruneDrafts(storage, draft.updatedAt, Math.floor(MAX_STORED_DRAFTS / 2));
    try {
      storage.setItem(key, raw);
      return true;
    } catch {
      return false;
    }
  }
}

/** Removes every draft (all users): logging out of a shared device. */
export function clearAllDrafts(storage: DraftStorage): void {
  for (const key of listDraftKeys(storage)) safeRemove(storage, key);
}

/**
 * What to do with a draft found when the chat opens, given what the server
 * has for its turn (when it was sent):
 * - `restore`: put the text back in the composer (never sent, or the send
 *   never reached the server).
 * - `keep`: the answer is in the chat but has no reply yet; leave the
 *   composer empty and keep the entry until the reply is confirmed.
 * - `discard`: the server confirmed the turn; the entry is stale.
 */
export type StoredDraftResolution = "restore" | "keep" | "discard";

export function resolveStoredDraft(
  draft: StoredDraft,
  server: { humanSaved: boolean; replySaved: boolean },
): StoredDraftResolution {
  if (!draft.turnId) return "restore";
  if (server.replySaved) return "discard";
  if (server.humanSaved) return "keep";
  return "restore";
}

type Timers = {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

export type DraftControllerOptions = {
  storage: DraftStorage | null;
  key: string;
  now?: () => number;
  delayMs?: number;
  timers?: Timers;
};

/**
 * Keeps one chat's draft in storage: debounced saves while typing, an
 * immediate flush (page hidden / unloading), and the clear rules:
 * - nothing is written before `hydrate` (the empty composer on mount must
 *   not wipe the saved draft before it is restored);
 * - `markSending` keeps the text, tagged with the turn id, while the
 *   composer is empty during the send;
 * - only `confirm(turnId)` of that turn, or an explicit `discard`, removes
 *   it. A failed send keeps it (and `release` hands it back to typing).
 */
export function createDraftController({
  storage,
  key,
  now = Date.now,
  delayMs = DRAFT_SAVE_DELAY_MS,
  timers = {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (handle) =>
      globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  },
}: DraftControllerOptions) {
  let hydrated = false;
  let pending: string | null = null;
  let timer: unknown = null;
  let sendingTurnId: string | null = null;

  function cancelTimer() {
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
  }

  function save(text: string) {
    pending = null;
    if (!storage) return;
    writeDraft(storage, key, { text, updatedAt: now() });
  }

  return {
    /**
     * Reads the saved draft once (cleaning up old entries) and starts
     * saving. `resolve` decides about a draft that was being sent.
     * Returns the text to put in the composer, if any.
     */
    hydrate(
      resolve: (draft: StoredDraft) => StoredDraftResolution = () => "restore",
    ): string | null {
      if (hydrated) return null;
      hydrated = true;
      if (!storage) return null;
      const at = now();
      pruneDrafts(storage, at);
      const draft = readDraft(storage, key, at);
      if (!draft) return null;
      const resolution = resolve(draft);
      if (resolution === "discard") {
        removeDraft(storage, key);
        return null;
      }
      if (resolution === "keep") {
        sendingTurnId = draft.turnId ?? null;
        return null;
      }
      return draft.text;
    },

    /** The composer's text changed. */
    change(text: string) {
      if (!hydrated) return;
      if (!text.trim() && sendingTurnId) {
        // The composer empties on send: keep the text that is on its way.
        cancelTimer();
        pending = null;
        return;
      }
      if (text.trim()) sendingTurnId = null;
      pending = text;
      cancelTimer();
      timer = timers.setTimeout(() => {
        timer = null;
        if (pending !== null) save(pending);
      }, delayMs);
    },

    /** Saves now (page hidden / unloading / unmount). */
    flush() {
      cancelTimer();
      if (pending !== null) save(pending);
    },

    /** The text was just sent as `turnId`: keep it until confirmed. */
    markSending(text: string, turnId: string) {
      cancelTimer();
      pending = null;
      hydrated = true;
      sendingTurnId = turnId;
      if (storage) writeDraft(storage, key, { text, updatedAt: now(), turnId });
    },

    /** The send was refused: the text goes back to being a plain draft. */
    release() {
      sendingTurnId = null;
    },

    /** The turn being sent is confirmed by the server: drop its draft. */
    confirm(turnId: string) {
      if (sendingTurnId !== turnId) return;
      sendingTurnId = null;
      cancelTimer();
      pending = null;
      if (storage) removeDraft(storage, key);
    },

    /** Drops the draft (discarded, skipped, interview over). */
    discard() {
      cancelTimer();
      pending = null;
      sendingTurnId = null;
      if (storage) removeDraft(storage, key);
    },

    /** The turn id whose text is kept until its reply, if any. */
    get sendingTurnId() {
      return sendingTurnId;
    },
  };
}

export type DraftController = ReturnType<typeof createDraftController>;
