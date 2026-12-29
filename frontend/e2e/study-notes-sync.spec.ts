import { expect, test, type Page } from "@playwright/test";

import { ORIGIN, stubApi } from "./helpers/api";
import { E2E_USER, signIn } from "./helpers/session";
import {
  studyRoadmapBackend,
  type RoadmapBackendOptions,
  type RoadmapCalls,
} from "./helpers/study-roadmap-backend";

// Study roadmap notes saved to the account, against a stubbed API (fictional
// data only).

test.use({ serviceWorkers: "block" });

const EMPTY_ARGUMENT = { direct: "", evidence: "", tradeOff: "", whenNot: "" };

const EMPTY_DONE = {
  watch: false,
  understand: false,
  notes: false,
  alone: false,
  practice: false,
};

/** Opens a collapsed roadmap step (only the next one to do starts open). */
async function openStep(page: Page, title: RegExp) {
  const toggle = page.getByRole("button", { name: title });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") {
    await toggle.click();
  }
}

async function open(
  page: Page,
  path: string,
  options: RoadmapBackendOptions & {
    locale?: "en" | "pt";
    localRoadmap?: { itemId: string; value: unknown };
  } = {},
) {
  const locale = options.locale ?? "en";
  const calls: Required<Omit<RoadmapCalls, "flashcardAnswers">> = {
    reviewSessions: [],
    statusChanges: [],
    roadmapSaves: [],
  };
  await signIn(page, { ...E2E_USER, interviewLocale: locale });
  if (options.localRoadmap) {
    const { itemId, value } = options.localRoadmap;
    // Written once, like a roadmap saved before sync existed.
    await page.addInitScript(
      ([key, json]) => {
        if (!sessionStorage.getItem("seeded")) {
          localStorage.setItem(key, json);
          sessionStorage.setItem("seeded", "1");
        }
      },
      [`hone:study-roadmap:${itemId}`, JSON.stringify(value)] as const,
    );
  }
  await page
    .context()
    .addCookies([{ name: "hone-site-locale", value: locale, url: ORIGIN }]);
  const unhandled = await stubApi(
    page,
    studyRoadmapBackend(locale, calls, options),
  );
  await page.goto(path);
  return { calls, unhandled };
}

test("notes are saved to the account once typing pauses", async ({ page }) => {
  const { calls, unhandled } = await open(page, "/study/topic/rv-idem");

  await openStep(page, /Take notes/);
  const definition = page.getByLabel("Definition in one sentence");
  await definition.pressSequentially("Same effect", { delay: 30 });
  // Still typing: nothing sent yet.
  expect(calls.roadmapSaves).toEqual([]);
  await definition.pressSequentially(" when repeated.", { delay: 30 });
  await page.getByRole("checkbox", { name: 'Mark "Watch" as done' }).check();

  await expect(
    page.getByRole("status").filter({ hasText: /^Saved$/ }),
  ).toBeVisible();
  // One request for the whole burst, with the latest text.
  expect(calls.roadmapSaves).toHaveLength(1);
  expect(calls.roadmapSaves[0]).toEqual({
    id: "rv-idem",
    body: {
      done: { ...EMPTY_DONE, watch: true },
      notes: {
        definition: "Same effect when repeated.",
        example: "",
        tradeOff: "",
      },
      argument: EMPTY_ARGUMENT,
    },
  });

  // The study card shows the progress and the notes.
  await page.getByRole("link", { name: "Back to Study" }).click();
  const card = page
    .getByRole("listitem")
    .filter({ hasText: "Idempotency keys" });
  await expect(card.getByText("Roadmap 1/5")).toBeVisible();
  await card.getByText("Your notes").click();
  await expect(card.getByText("Same effect when repeated.")).toBeVisible();
  // A topic without a roadmap shows neither.
  const other = page
    .getByRole("listitem")
    .filter({ hasText: "Distributed tracing" });
  await expect(other.getByTestId("roadmap-card-summary")).toHaveCount(0);
  // Opening the notes grows only that card, not its neighbor in the row.
  const [cardBox, otherBox] = await Promise.all([
    card.boundingBox(),
    other.boundingBox(),
  ]);
  if (cardBox && otherBox && Math.abs(cardBox.y - otherBox.y) < 1) {
    expect(otherBox.height).toBeLessThan(cardBox.height - 40);
  }
  expect(unhandled).toEqual([]);
});

test("notes saved on another device are loaded", async ({ page }) => {
  await open(page, "/study/topic/rv-obs", {
    locale: "pt",
    roadmaps: {
      "rv-obs": {
        done: { ...EMPTY_DONE, watch: true, understand: true, notes: true },
        notes: {
          definition: "Seguir uma requisição entre serviços.",
          example: "",
          tradeOff: "Custo de armazenar spans.",
        },
        updatedAt: "2026-12-27T10:00:00Z",
      },
    },
  });

  await expect(page.getByTestId("roadmap-progress")).toContainText("3 de 5");
  await openStep(page, /Anote/);
  await expect(page.getByLabel("Definição em 1 frase")).toHaveValue(
    "Seguir uma requisição entre serviços.",
  );
  await expect(page.getByLabel("O trade-off principal")).toHaveValue(
    "Custo de armazenar spans.",
  );
});

test("a roadmap kept only on this device is uploaded once", async ({
  page,
}) => {
  const local = {
    done: { ...EMPTY_DONE, watch: true },
    notes: { definition: "Written before sync.", example: "", tradeOff: "" },
  };
  const { calls } = await open(page, "/study/topic/rv-idem", {
    localRoadmap: { itemId: "rv-idem", value: local },
  });

  await openStep(page, /Take notes/);
  await expect(page.getByLabel("Definition in one sentence")).toHaveValue(
    "Written before sync.",
  );
  await expect.poll(() => calls.roadmapSaves.length).toBe(1);
  expect(calls.roadmapSaves[0]).toEqual({
    id: "rv-idem",
    body: { ...local, argument: EMPTY_ARGUMENT },
  });

  // The server has it now: a reload does not upload it again.
  await page.reload();
  await openStep(page, /Take notes/);
  await expect(page.getByLabel("Definition in one sentence")).toHaveValue(
    "Written before sync.",
  );
  await page.waitForTimeout(1_200);
  expect(calls.roadmapSaves).toHaveLength(1);
});

test("a failed save keeps the text and offers a retry", async ({ page }) => {
  const { calls } = await open(page, "/study/topic/rv-idem", {
    failSaves: { status: 500, count: 1 },
  });

  await openStep(page, /Take notes/);
  await page.getByLabel("The main trade-off").fill("Storing keys costs space.");

  const error = page.getByTestId("roadmap-save-error");
  await expect(error).toContainText(
    "Not saved yet. Your notes are kept on this device.",
  );
  // Never the raw server message.
  await expect(page.getByText(/pg pool/)).toHaveCount(0);
  await expect(page.getByLabel("The main trade-off")).toHaveValue(
    "Storing keys costs space.",
  );

  await error.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Saved$/ }),
  ).toBeVisible();
  expect(calls.roadmapSaves).toHaveLength(2);
  expect(calls.roadmapSaves[1]?.body).toMatchObject({
    notes: { tradeOff: "Storing keys costs space." },
  });
});
