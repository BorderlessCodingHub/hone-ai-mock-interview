import { describe, expect, it } from "vitest";

import { addDays, localDateKey, weekStartKey } from "./local-date";
import { derivePracticeRhythm } from "./practice-rhythm";
import { makeSession } from "./test-fixtures";

// Monday, Dec 28 2026, midday UTC.
const NOW = new Date("2026-12-28T12:00:00Z");

describe("local-date helpers", () => {
  it("reads the calendar day in the given time zone", () => {
    expect(localDateKey("2026-12-28T01:00:00Z", "UTC")).toBe("2026-12-28");
    expect(localDateKey("2026-12-28T01:00:00Z", "America/Sao_Paulo")).toBe(
      "2026-12-27",
    );
    expect(localDateKey("2026-12-27T20:00:00Z", "Asia/Tokyo")).toBe(
      "2026-12-28",
    );
    expect(localDateKey("not a date", "UTC")).toBeNull();
  });

  it("moves across months, years and DST without drifting", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09"); // US DST start
  });

  it("starts weeks on Monday", () => {
    expect(weekStartKey("2026-12-28")).toBe("2026-12-28"); // Monday
    expect(weekStartKey("2027-01-03")).toBe("2026-12-28"); // Sunday
    expect(weekStartKey("2026-12-27")).toBe("2026-12-21"); // Sunday before
  });
});

describe("derivePracticeRhythm", () => {
  it("returns six empty weeks and no streak without sessions", () => {
    const rhythm = derivePracticeRhythm([], { now: NOW, timeZone: "UTC" });
    expect(rhythm.weeks.map((week) => week.start)).toEqual([
      "2026-11-23",
      "2026-11-30",
      "2026-12-07",
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
    expect(rhythm.weeks.every((week) => week.count === 0)).toBe(true);
    expect(rhythm.weeks.at(-1)?.isCurrent).toBe(true);
    expect(rhythm).toMatchObject({
      finishedInRange: 0,
      streakDays: 0,
      practicedToday: false,
    });
  });

  it("counts finished interviews per week and drops older ones", () => {
    const sessions = [
      makeSession({ id: "a", createdAt: "2026-12-28T09:00:00Z" }),
      makeSession({ id: "b", createdAt: "2026-12-22T09:00:00Z" }),
      makeSession({ id: "c", createdAt: "2026-12-27T23:00:00Z" }),
      makeSession({ id: "old", createdAt: "2026-11-01T09:00:00Z" }),
      makeSession({
        id: "open",
        isFinished: false,
        createdAt: "2026-12-28T10:00:00Z",
      }),
    ];
    const rhythm = derivePracticeRhythm(sessions, {
      now: NOW,
      timeZone: "UTC",
    });
    expect(rhythm.weeks.map((week) => week.count)).toEqual([0, 0, 0, 0, 2, 1]);
    expect(rhythm.finishedInRange).toBe(3);
  });

  it("puts a late-night session in the user's local week", () => {
    // Sunday 23:00 in São Paulo is Monday 02:00 UTC.
    const sessions = [makeSession({ createdAt: "2026-12-28T02:00:00Z" })];
    const utc = derivePracticeRhythm(sessions, { now: NOW, timeZone: "UTC" });
    const saoPaulo = derivePracticeRhythm(sessions, {
      now: NOW,
      timeZone: "America/Sao_Paulo",
    });
    expect(utc.weeks.at(-1)?.count).toBe(1);
    expect(saoPaulo.weeks.at(-1)?.count).toBe(0);
    expect(saoPaulo.weeks.at(-2)?.count).toBe(1);
  });

  it("counts a streak through today", () => {
    const sessions = [
      "2026-12-28",
      "2026-12-27",
      "2026-12-26",
      "2026-12-24",
    ].map((day, index) =>
      makeSession({ id: `s${index}`, createdAt: `${day}T10:00:00Z` }),
    );
    const rhythm = derivePracticeRhythm(sessions, {
      now: NOW,
      timeZone: "UTC",
    });
    expect(rhythm.streakDays).toBe(3);
    expect(rhythm.practicedToday).toBe(true);
  });

  it("keeps yesterday's streak alive until today ends", () => {
    const sessions = [
      makeSession({ id: "a", createdAt: "2026-12-27T10:00:00Z" }),
      makeSession({ id: "b", createdAt: "2026-12-26T10:00:00Z" }),
    ];
    const rhythm = derivePracticeRhythm(sessions, {
      now: NOW,
      timeZone: "UTC",
    });
    expect(rhythm.streakDays).toBe(2);
    expect(rhythm.practicedToday).toBe(false);
  });

  it("breaks the streak after a day without practice", () => {
    const sessions = [makeSession({ createdAt: "2026-12-26T10:00:00Z" })];
    expect(
      derivePracticeRhythm(sessions, { now: NOW, timeZone: "UTC" }).streakDays,
    ).toBe(0);
  });

  it("counts an answered unfinished interview as practice, not an untouched one", () => {
    const answered = makeSession({
      id: "answered",
      isFinished: false,
      turnCount: 2,
      createdAt: "2026-12-28T10:00:00Z",
    });
    const untouched = makeSession({
      id: "untouched",
      isFinished: false,
      turnCount: 1,
      createdAt: "2026-12-27T10:00:00Z",
    });
    const rhythm = derivePracticeRhythm([answered, untouched], {
      now: NOW,
      timeZone: "UTC",
    });
    expect(rhythm.streakDays).toBe(1);
    expect(rhythm.finishedInRange).toBe(0);
  });

  it("reads today in the user's time zone", () => {
    // 01:00 UTC on Dec 28 is still Dec 27 in São Paulo.
    const now = new Date("2026-12-28T01:00:00Z");
    const sessions = [makeSession({ createdAt: "2026-12-27T15:00:00Z" })];
    const rhythm = derivePracticeRhythm(sessions, {
      now,
      timeZone: "America/Sao_Paulo",
    });
    expect(rhythm.practicedToday).toBe(true);
    expect(rhythm.weeks.at(-1)?.start).toBe("2026-12-21");
  });

  it("skips sessions with an invalid date", () => {
    const rhythm = derivePracticeRhythm(
      [makeSession({ createdAt: "garbage" })],
      { now: NOW, timeZone: "UTC" },
    );
    expect(rhythm.finishedInRange).toBe(0);
  });
});
