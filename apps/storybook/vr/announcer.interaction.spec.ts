import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chromiumOnly, TOOL } from "./engines";

/** D180: which live regions a screen reader can reach, and what they hold, read
 * from Chromium's accessibility tree. An open modal makes the rest of the page
 * inert and Chromium drops inert live regions from the tree, which jsdom does
 * not do. No screenshots, so it passes on macOS as well as CI. */

const story = (id: string) => `/iframe.html?id=components-psiprovider--${id}&globals=theme:light`;

interface AXNode {
  nodeId: string;
  ignored: boolean;
  childIds?: string[];
  role?: { value?: string };
  name?: { value?: string };
  properties?: { name: string; value: { value?: unknown } }[];
}

/** Every exposed live region, as "polite: text". Toasts' own wrappers count. */
async function liveRegions(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Accessibility.enable");
  const { nodes } = (await cdp.send("Accessibility.getFullAXTree")) as unknown as { nodes: AXNode[] };
  await cdp.detach();
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const liveOf = (n: AXNode) => n.properties?.find((p) => p.name === "live")?.value.value;
  const text = (n: AXNode): string =>
    n.role?.value === "StaticText"
      ? (n.name?.value ?? "")
      : (n.childIds ?? []).map((id) => text(byId.get(id)!)).filter(Boolean).join(" ");
  const parents = new Map(nodes.flatMap((n) => (n.childIds ?? []).map((id) => [id, n] as const)));
  // A region's own node only, in case the property is reported on descendants.
  const inLive = (n: AXNode): boolean => {
    const parent = parents.get(n.nodeId);
    return parent !== undefined && (!!liveOf(parent) || inLive(parent));
  };
  return nodes
    .filter((n) => !n.ignored && liveOf(n) && liveOf(n) !== "off" && !inLive(n))
    .map((n) => `${String(liveOf(n))}: ${text(n)}`.trim())
    .sort();
}

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

/** The page's timers run only when a test says so: a line stays a second, and a
 * loaded machine can take longer than that to read the tree. */
async function open(page: Page, id: string) {
  await page.clock.install();
  await page.goto(story(id), { waitUntil: "networkidle" });
  await page.clock.pauseAt(Date.now() + 60_000);
}

/** Reads the tree every `step` ms of the page's time until it holds `lines`. */
const heard = (page: Page, lines: string[], step = 10) =>
  expect
    .poll(
      async () => {
        await page.clock.runFor(step);
        return liveRegions(page);
      },
      { intervals: [20], timeout: 15_000 },
    )
    .toEqual(lines);
/** The last line has left, so the next one cannot be mistaken for it. */
const silence = (page: Page) => heard(page, ["assertive:", "polite:"], 200);

test("one polite and one assertive region are exposed, wherever the open dialog is @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "with-dialogs");
  await silence(page);
  await press(page, "Say on the page");
  await heard(page, ["assertive:", "polite: Said on the page"]);
  await silence(page);

  await press(page, "Open outer");
  await silence(page);
  await press(page, "Say in outer");
  await heard(page, ["assertive:", "polite: Said in outer"]);
  await silence(page);

  await press(page, "Open inner");
  await press(page, "Say in inner");
  await heard(page, ["assertive:", "polite: Said in inner"]);
  await silence(page);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Inner" })).toBeHidden();
  await press(page, "Say in outer");
  await heard(page, ["assertive:", "polite: Said in outer"]);
  await silence(page);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await press(page, "Say on the page");
  await heard(page, ["assertive:", "polite: Said on the page"]);
});

test("a line announced as the dialog closes is said on the page @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "with-dialogs");
  await press(page, "Open outer");
  await press(page, "Save and close");
  await heard(page, ["assertive:", "polite: Saved"]);
  await expect(page.getByRole("dialog")).toBeHidden();
});

for (const [id, name] of [["with-dialogs", "with a PsiProvider"], ["toasts-alone", "without a PsiProvider"]] as const) {
  test(`a toast raised in a dialog, and in a nested one, is said there, ${name} @interaction`, async ({ page }) => {
    chromiumOnly(TOOL.tree);
    await open(page, id);
    await press(page, "Open outer");
    await press(page, "Toast in outer");
    await heard(page, ["assertive: Error: Failed in outer", "polite:"]);
    await silence(page);
    await press(page, "Say in outer");
    await heard(page, ["assertive:", "polite: Said in outer"]);
    await press(page, "Open inner");
    await press(page, "Toast in inner");
    await heard(page, ["assertive: Error: Failed in inner", "polite:"]);
  });
}

/* D202: Psi's copy is written 100ms after the toast, and by then the app has moved its region into the dialog. */
test("a toast raised as a dialog opens stands once, when the app moves the region into it @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "region-moved-by-the-app");
  await press(page, "Open and toast");
  await expect(page.locator("dialog[open] [data-psi-toast-region]")).toBeVisible();
  const copies = async (text: string) => {
    const seen: number[] = [];
    // Past the 100ms wait and well into the second a copy stays.
    for (let i = 0; i < 10; i++) {
      await page.clock.runFor(50);
      seen.push((await liveRegions(page)).filter((line) => line.includes(text)).length);
    }
    return seen;
  };
  expect(await copies("Order filled")).toEqual(Array(10).fill(1));
  await press(page, "Toast in outer");
  expect(await copies("Failed in outer")).toEqual(Array(10).fill(1));
});

/* D190: another library's native modal over a Psi Dialog makes that dialog inert too. */
for (const [id, name] of [
  ["under-another-modal", "with a PsiProvider"],
  ["under-another-modal-alone", "without a PsiProvider"],
] as const) {
  test(`a line said over another library's modal is heard in it, ${name} @interaction`, async ({ page }) => {
    chromiumOnly(TOOL.tree);
    await open(page, id);
    await press(page, "Open outer");
    await press(page, "Say in outer");
    await heard(page, ["assertive:", "polite: Said in outer"]);
    await silence(page);

    await press(page, "Open theirs");
    await press(page, "Say in theirs");
    await heard(page, ["assertive:", "polite: Said in theirs"]);
    await silence(page);
    await press(page, "Toast in theirs");
    await heard(page, ["assertive: Error: Failed in theirs", "polite:"]);
    await silence(page);

    await press(page, "Close theirs");
    await press(page, "Say in outer");
    await heard(page, ["assertive:", "polite: Said in outer"]);
    await silence(page);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    // Nothing of Psi's is left in a dialog that is not its own.
    await expect(page.locator("dialog[aria-label=Theirs] [data-psi-live-region]")).toHaveCount(0);
  });
}

test("a provider inside another library's modal over a Psi Dialog is heard @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "voice-in-another-modal");
  await press(page, "Open outer");
  await press(page, "Open theirs");
  await press(page, "Say in theirs");
  await expect
    .poll(
      async () => {
        await page.clock.runFor(10);
        return (await liveRegions(page)).filter((line) => line.includes("Said"));
      },
      { intervals: [20], timeout: 15_000 },
    )
    .toEqual(["polite: Said in theirs"]);
});

test("the regions take no room in the dialog and add no scrolling @interaction", async ({ page }) => {
  const box = async (id: string) => {
    await page.goto(story(id), { waitUntil: "networkidle" });
    await press(page, "Open outer");
    const dialog = page.getByRole("dialog", { name: "Outer" });
    await expect(dialog).toBeVisible();
    // The opening motion, however long a busy runner takes for it.
    await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    return dialog.evaluate((el) => ({
      regions: el.querySelectorAll("[data-psi-live-region]").length,
      height: el.getBoundingClientRect().height,
      scrolls: [el, ...el.querySelectorAll("*")].filter(
        (e) => e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY),
      ).length,
    }));
  };
  const off = await box("off");
  const on = await box("with-dialogs");
  expect(off.regions).toBe(0);
  expect(on).toEqual({ ...off, regions: 2 });
});

test("announce={false} exposes no live region, on the page or in a dialog @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "off");
  await press(page, "Toast on the page");
  expect(await liveRegions(page)).toEqual([]);
  await press(page, "Open outer");
  await press(page, "Say in outer");
  await page.clock.runFor(200);
  expect(await liveRegions(page)).toEqual([]);
});

test("without a PsiProvider a toast raised just before the dialog closes is said on the page @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "toasts-alone");
  await press(page, "Open outer");
  await press(page, "Save later and close");
  // Four regions for a moment: the toasts' own two, which held the toast while
  // they were inert, and the pair that says it.
  await heard(page, ["assertive:", "assertive:", "polite: Saved later", "polite: Saved later"]);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator("[data-psi-live-region]", { hasText: "Saved later" })).toHaveCount(1);
  await page.clock.runFor(1500);
  await expect(page.locator("[data-psi-live-region]")).toHaveCount(0);
});

for (const [id, name] of [
  ["select-in-a-label", "Country"],
  // What the provider spares it: the live text joins the name.
  ["select-in-a-label-alone", "Country Options loaded"],
] as const) {
  test(`a Select in a <label> that has just loaded is named "${name}" (${id}) @interaction`, async ({ page }) => {
    chromiumOnly(TOOL.tree);
    await open(page, id);
    await press(page, "Finish loading in a second");
    const select = page.getByRole("combobox");
    await select.focus();
    await page.clock.runFor(1000);
    await heard(page, id === "select-in-a-label" ? ["assertive:", "polite: Options loaded"] : ["polite: Options loaded"]);
    await expect(select).toHaveAccessibleName(name);
  });
}
