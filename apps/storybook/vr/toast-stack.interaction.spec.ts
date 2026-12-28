import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D232: short news piles up behind the newest, the pile opens for whoever reads
 * it, and a closed toast leaves as a picture while it is gone for everyone else.
 * No screenshots, so it passes on macOS as well as CI. */

test.describe.configure({ mode: "parallel" });

const HEIGHT = 58;
const EDGE = 8;
const GAP = 8;
/** From the bottom of the window to the news: the padding, and the gap to the half for errors. */
const REST = 24;

const story = (args = "") => `/iframe.html?id=feedback-toast--stack&globals=theme:light${args && `&args=${args}`}`;
const toasts = (page: Page) => page.locator("[data-psi-toast]");
const named = (page: Page, text: string) => toasts(page).filter({ hasText: text });
const region = (page: Page) => page.locator("[data-psi-toast-region]");
const pictures = (page: Page) => page.locator("[data-psi-toast-leaving] > *");
const still = (page: Page) => page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));

/** Presses buttons from script, so the pointer and the focus stay where they are. */
const press = (page: Page, ...names: string[]) =>
  page.evaluate(async (names) => {
    for (const name of names) {
      [...document.querySelectorAll("button")].find((b) => b.textContent === name)!.click();
      await new Promise((done) => setTimeout(done));
    }
  }, names);

/** Each toast's place as the page has them, the oldest first, at rest. */
async function boxes(page: Page) {
  await still(page);
  return toasts(page).evaluateAll((els) =>
    els.map((el) => {
      const { top, bottom, left, right, height, width } = el.getBoundingClientRect();
      return { top: Math.round(top), bottom: Math.round(bottom), left: Math.round(left), right: Math.round(right), height, width, opacity: getComputedStyle(el).opacity };
    }),
  );
}

/** Whether no toast lies over another. */
async function apart(page: Page) {
  const all = (await boxes(page)).sort((a, b) => a.top - b.top);
  return all.every((box, i) => i === 0 || Math.abs(box.top - all[i - 1]!.bottom - GAP) <= 1);
}

const awayFromToasts = (page: Page) => page.mouse.move(400, 300);

/** An iframe under the whole page: it takes the pointer's events and a tap for itself. */
const addFrame = (page: Page) =>
  page.evaluate(async () => {
    const frame = document.createElement("iframe");
    frame.srcdoc = "<p>Another page</p>";
    frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
    document.body.append(frame);
    await new Promise((done) => frame.addEventListener("load", done));
  });

async function open(page: Page, args = "") {
  await page.goto(story(args), { waitUntil: "networkidle" });
  await awayFromToasts(page);
}

test("the newest is in front at the edge, and each behind shows 8px and is smaller @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save", "Save");
  const [fourth, third, second, front] = await boxes(page);
  expect(front!.bottom).toBe(800 - REST);
  expect(front!.height).toBeCloseTo(HEIGHT, 0);
  expect(second!.top).toBe(front!.top - EDGE);
  expect(third!.top).toBe(front!.top - 2 * EDGE);
  expect(second!.width / front!.width).toBeCloseTo(0.95);
  expect(third!.width / front!.width).toBeCloseTo(0.9);
  expect([fourth, third, second, front].map((box) => box!.opacity)).toEqual(["0", "1", "1", "1"]);
  // What a pointer finds there is the newest.
  const top = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-psi-toast]")?.textContent, {
    x: front!.left + 100,
    y: front!.top + 20,
  });
  expect(top).toContain("Draft 4 saved.");
});

test("the pointer opens the pile, the front one stays, the way between is safe, and it closes behind it @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save");
  const before = (await boxes(page)).at(-1)!;
  await page.mouse.move(before.left + 60, before.top + 30);
  await expect.poll(() => apart(page)).toBe(true);
  const after = await boxes(page);
  expect(after.at(-1)).toEqual(before);
  // Up through the space to the oldest, a pixel at a time.
  for (let y = before.top + 30; y > after[0]!.top + 20; y--) await page.mouse.move(before.left + 60, y);
  expect(await boxes(page)).toEqual(after);
  await awayFromToasts(page);
  await expect.poll(() => apart(page)).toBe(false);
  expect((await boxes(page)).at(-1)).toEqual(before);
});

test("the edge of a covered toast opens the pile too @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save");
  const [oldest] = await boxes(page);
  await page.mouse.move(oldest!.left + 60, oldest!.top + 3);
  await expect.poll(() => apart(page)).toBe(true);
  expect(await toasts(page).first().getAttribute("data-psi-toast-open")).not.toBeNull();
});

test("Tab goes to the oldest, opens the pile, and down the stack; leaving closes it @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save");
  await page.getByRole("button", { name: "Open dialog" }).focus();
  await page.keyboard.press("Tab");
  await expect(named(page, "Draft 1 saved.").getByRole("button")).toBeFocused();
  await expect.poll(() => apart(page)).toBe(true);
  const [first, second, third] = await boxes(page);
  expect(first!.top).toBeLessThan(second!.top);
  expect(second!.top).toBeLessThan(third!.top);
  await page.keyboard.press("Shift+Tab");
  await expect.poll(() => apart(page)).toBe(false);
});

test("F8 opens the pile @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save");
  await page.keyboard.press("F8");
  await expect(region(page)).toBeFocused();
  await expect.poll(() => apart(page)).toBe(true);
});

test.describe("by touch", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 700 } });

  test("a tap opens the pile and holds the timers, and a tap elsewhere ends both @interaction", async ({ page }) => {
    await page.clock.install();
    await page.goto(story("duration:5000"), { waitUntil: "networkidle" });
    await page.clock.pauseAt(Date.now() + 60_000);
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent === "Three at once")!.click());
    await expect(toasts(page)).toHaveCount(3);
    expect(await apart(page)).toBe(false);
    await named(page, "Row 3 updated.").getByText("Row 3 updated.").tap();
    await expect.poll(() => apart(page)).toBe(true);
    await page.clock.runFor(30_000);
    await expect(toasts(page)).toHaveCount(3);
    for (const toast of await toasts(page).all()) await expect(toast).toBeInViewport({ ratio: 1 });

    await page.touchscreen.tap(180, 300);
    await expect.poll(() => apart(page)).toBe(false);
    await page.clock.runFor(30_000);
    await expect(toasts(page)).toHaveCount(0);
  });

  test("a tap in an iframe closes the pile, and a tap on a toast alone opens nothing later @interaction", async ({ page, browserName }) => {
    await page.goto(story(), { waitUntil: "networkidle" });
    await addFrame(page);
    await press(page, "Save");
    await still(page);
    await named(page, "Draft 1 saved.").getByText("Draft 1 saved.").tap();
    await press(page, "Save");
    expect(await apart(page)).toBe(false);
    await named(page, "Draft 2 saved.").getByText("Draft 2 saved.").tap();
    await expect.poll(() => apart(page)).toBe(true);
    if (browserName === "webkit") return; // it reports a finger in an iframe to nobody
    await page.touchscreen.tap(180, 200);
    await expect.poll(() => apart(page)).toBe(false);
  });

  test("a second tap closes the pile, and one on a dismiss button dismisses @interaction", async ({ page }) => {
    await page.goto(story(), { waitUntil: "networkidle" });
    await press(page, "Save", "Save", "Save");
    await still(page);
    await named(page, "Draft 3 saved.").getByText("Draft 3 saved.").tap();
    await expect.poll(() => apart(page)).toBe(true);
    await named(page, "Draft 2 saved.").getByRole("button").tap();
    await expect(toasts(page)).toHaveCount(2);
    await expect.poll(() => apart(page)).toBe(true);
    await named(page, "Draft 3 saved.").getByText("Draft 3 saved.").tap();
    await expect.poll(() => apart(page)).toBe(false);
  });
});

test("an error and a toast with an action are never covered, and end the pile @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Cancel order", "Save", "Save", "Fail");
  await still(page);
  const all = await boxes(page);
  const at = async (text: string) => all[(await toasts(page).allTextContents()).findIndex((t) => t.includes(text))]!;
  const [one, two, action, four, five, error] = await Promise.all(
    ["Draft 1 ", "Draft 2 ", "Order cancelled.", "Draft 4 ", "Draft 5 ", "Could not"].map(at),
  );
  expect(error!.bottom).toBe(800 - 16);
  expect(five!.bottom).toBe(error!.top - GAP);
  expect(four!.top).toBe(five!.top - EDGE);
  expect(action!.bottom).toBe(four!.top - GAP);
  expect(two!.bottom).toBe(action!.top - GAP);
  expect(one!.top).toBe(two!.top - EDGE);
});

test("a toast updated in place is the latest news: it stands in full until something newer comes @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Sync", "Save");
  expect(await apart(page)).toBe(false);
  await press(page, "Sync");
  await expect(toasts(page)).toHaveCount(2);
  expect(await apart(page)).toBe(true);
  await press(page, "Save");
  await expect(toasts(page)).toHaveCount(3);
  const [sync, two, front] = await boxes(page);
  expect([sync!.top, two!.top]).toEqual([front!.top - 2 * EDGE, front!.top - EDGE]);
});

test("under a dialog nobody can open the pile, so there is none @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save");
  expect(await apart(page)).toBe(false);
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.poll(() => apart(page)).toBe(true);
  await page.getByRole("button", { name: "Save inside" }).click();
  await expect(toasts(page)).toHaveCount(4);
  expect(await apart(page)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => apart(page)).toBe(false);
});

test("a taller toast behind a lower one is cut off there, and whole when the pile is open @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save many", "Save");
  await still(page);
  const front = (await boxes(page)).at(-1)!;
  const below = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-psi-toast]") ?? null, {
    x: front.left + 60,
    y: front.bottom + 6,
  });
  expect(below).toBeNull();
  await page.keyboard.press("F8");
  await expect.poll(() => apart(page)).toBe(true);
  await expect.poll(() => toasts(page).first().evaluate((el) => getComputedStyle(el).clipPath)).toBe("none");
});

test("`expanded` shows every toast in full @interaction", async ({ page }) => {
  await open(page, "expanded:!true");
  await press(page, "Save", "Save", "Save");
  expect(await apart(page)).toBe(true);
});

for (const dir of ["ltr", "rtl"] as const) {
  for (const placement of ["top-start", "top-end", "bottom-start", "bottom-end"] as const) {
    test(`${placement}, ${dir}: the newest is at the edge, the rest behind it away from the edge, and a closed one goes to its own side @interaction`, async ({ page }) => {
      await open(page, `placement:${placement}`);
      await page.evaluate((d) => (document.documentElement.dir = d), dir);
      await press(page, "Save", "Save", "Save");
      const [, second, front] = await boxes(page);
      const top = placement.startsWith("top");
      const left = placement.endsWith("start") === (dir === "ltr");
      expect(top ? front!.top : 800 - front!.bottom).toBe(top ? 16 : REST);
      expect(left ? front!.left : 1000 - front!.right).toBe(16);
      expect(top ? second!.bottom - front!.bottom : front!.top - second!.top).toBe(EDGE);

      const way = await page.evaluate(() => {
        const toast = [...document.querySelectorAll("[data-psi-toast]")].at(-1)!;
        const from = toast.getBoundingClientRect();
        toast.querySelector("button")!.click();
        return new Promise<number[]>((done) =>
          setTimeout(() => {
            const copy = document.querySelector("[data-psi-toast-leaving] > *")!;
            const [move] = copy.getAnimations();
            move!.pause();
            move!.currentTime = 0;
            const start = copy.getBoundingClientRect();
            move!.currentTime = 199;
            const end = copy.getBoundingClientRect();
            move!.finish();
            done([start.left - from.left, start.top - from.top, start.width - from.width, end.left - from.left, end.top - from.top]);
          }),
        );
      });
      for (const n of [way[0]!, way[1]!, way[2]!, way[4]!]) expect(Math.abs(n)).toBeLessThanOrEqual(1);
      expect(Math.abs(way[3]! - (left ? -64 : 64))).toBeLessThanOrEqual(2);
      await expect(pictures(page)).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1000);
    });
  }
}

test("a closed toast is gone at once: from the page, for a click, for a screen reader and for focus @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save");
  await still(page);
  await page.getByRole("button", { name: "Open dialog" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const seen = await page.evaluate(async () => {
    const toast = [...document.querySelectorAll<HTMLElement>("[data-psi-toast]")].at(-1)!;
    const { left, top } = toast.getBoundingClientRect();
    (document.activeElement as HTMLElement).click();
    await new Promise((done) => setTimeout(done));
    const layer = document.querySelector<HTMLElement>("[data-psi-toast-leaving]")!;
    return {
      count: document.querySelectorAll("[data-psi-toast]").length,
      copies: layer.childElementCount,
      layer: [layer.getAttribute("aria-hidden"), layer.inert],
      marks: layer.querySelectorAll("[id], [name], [data-psi-toast], [data-psi-toast-dismiss]").length,
      hit: layer.contains(document.elementFromPoint(left + 100, top + 20)),
      focus: document.activeElement!.closest("[data-psi-toast]")?.textContent,
      spoken: [...document.querySelectorAll("[role=status], [role=alert]")].some((el) => el.contains(layer)),
    };
  });
  expect(seen).toEqual({ count: 1, copies: 1, layer: ["true", true], marks: 0, hit: false, focus: "Draft 1 saved.", spoken: false });
  await expect(page.locator("[data-psi-toast-leaving]")).toHaveCount(0);
});

test("one closed in the middle of an open pile: those behind it come down into its place @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save many", "Save");
  await named(page, "Draft 3 saved.").hover();
  await expect.poll(() => apart(page)).toBe(true);
  await named(page, "Three of the five").getByRole("button").click();
  await expect(toasts(page)).toHaveCount(2);
  expect(await apart(page)).toBe(true);
});

test("several closed at once, and one closed while another comes, end in the right place @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Fail", "Save", "Cancel order", "Clear", "Save");
  await expect(pictures(page)).toHaveCount(0);
  await expect(toasts(page)).toHaveCount(1);
  expect((await boxes(page))[0]!.bottom).toBe(800 - REST);

  await page.evaluate(() => {
    (document.querySelector("[data-psi-toast] button") as HTMLElement).click();
    [...document.querySelectorAll("button")].find((b) => b.textContent === "Three at once")!.click();
  });
  await expect(toasts(page)).toHaveCount(3);
  const [, second, front] = await boxes(page);
  expect(front!.bottom).toBe(800 - REST);
  expect(second!.top).toBe(front!.top - EDGE);
  expect(await toasts(page).evaluateAll((els) => els.map((el) => el.style.cssText.replace(/--_toast-height: \d+px;/, "")).join(""))).toBe("");
});

test("turned back halfway, a toast goes on from where it is drawn @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save");
  await still(page);
  const jump = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const [behind, front] = [...document.querySelectorAll<HTMLElement>("[data-psi-toast]")] as [HTMLElement, HTMLElement];
    const over = (type: string, to: Element, from: Element | null) =>
      to.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerId: 1, pointerType: "mouse", relatedTarget: from }));
    over("pointerover", front, null);
    while (behind.getAnimations().length === 0) await frame();
    for (const move of behind.getAnimations()) {
      move.pause();
      move.currentTime = 90;
    }
    const halfway = behind.getBoundingClientRect().top;
    over("pointerover", document.body, front);
    for (const move of behind.getAnimations()) {
      move.pause();
      move.currentTime = 0;
    }
    const back = behind.getBoundingClientRect().top;
    for (const move of behind.getAnimations()) move.finish();
    return { moved: front.getBoundingClientRect().top - halfway, jump: Math.abs(back - halfway) };
  });
  expect(jump.moved).toBeGreaterThan(20);
  expect(jump.jump).toBeLessThan(1);
});

test("in a low window the pile opens around the front one, and every toast can be reached @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 200 });
  await open(page);
  await press(page, "Save", "Save", "Save", "Save");
  const front = (await boxes(page)).at(-1)!;
  await page.mouse.move(front.left + 60, front.top + 20);
  await expect.poll(() => apart(page)).toBe(true);
  expect((await boxes(page)).at(-1)!.top).toBe(front.top);
  await page.mouse.move(300, 20);
  for (const toast of await toasts(page).all()) {
    await toast.getByRole("button").focus();
    await page.keyboard.press("Shift");
    await still(page);
    await expect(toast).toBeInViewport({ ratio: 1 });
  }
});

test("on a phone the pile fits, and nothing scrolls sideways while one leaves @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await open(page);
  await press(page, "Save many", "Save many", "Save");
  await still(page);
  for (const box of await boxes(page)) {
    expect(box.left).toBeGreaterThanOrEqual(16);
    expect(box.right).toBeLessThanOrEqual(320 - 16);
  }
  await named(page, "Draft 3 saved.").getByRole("button").click();
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.querySelector("[data-psi-toast-region]")!.scrollWidth <= innerWidth])).toEqual([320, true]);
});

test("with reduced motion the pile is there and opens, nothing travels, and no picture is left @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await press(page, "Save", "Save", "Save");
  const run = (act: string) =>
    page.evaluate(async (act) => {
      const front = [...document.querySelectorAll<HTMLElement>("[data-psi-toast]")].at(-1)!;
      if (act === "open") document.querySelector<HTMLElement>("[data-psi-toast-region]")!.focus();
      else front.querySelector("button")!.click();
      await new Promise((done) => setTimeout(done));
      return {
        moving: document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest("[data-psi-toast-region]")).length,
        copies: document.querySelectorAll("[data-psi-toast-leaving]").length,
      };
    }, act);
  expect(await apart(page)).toBe(false);
  await page.keyboard.press("F8");
  expect(await run("open")).toEqual({ moving: 0, copies: 0 });
  expect(await apart(page)).toBe(true);
  expect(await run("close")).toEqual({ moving: 0, copies: 0 });
  await expect(toasts(page)).toHaveCount(2);
});

test("a toast that is being read is not covered by the next one @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save");
  await named(page, "Draft 1 saved.").getByRole("button").focus();
  await page.keyboard.press("Shift");
  await press(page, "Save");
  expect(await apart(page)).toBe(true);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect.poll(() => apart(page)).toBe(false);

  await press(page, "Clear", "Save");
  const [only] = await boxes(page);
  await page.mouse.move(only!.left + 60, only!.top + 30);
  await press(page, "Save");
  expect(await apart(page)).toBe(true);
});

test("a pointer that goes from the gap into an iframe closes the pile @interaction", async ({ page }) => {
  await open(page);
  await addFrame(page);
  await press(page, "Save", "Save");
  const front = (await boxes(page)).at(-1)!;
  await page.mouse.move(front.left + 60, front.top + 30);
  expect(await apart(page)).toBe(true);
  // Through the gap to the other toast it stays open.
  await page.mouse.move(front.left + 60, front.top - GAP / 2);
  await page.mouse.move(front.left + 60, front.top - GAP - 20);
  await page.waitForTimeout(600);
  expect(await apart(page)).toBe(true);
  await page.mouse.move(front.left + 60, front.top - GAP / 2);
  await page.mouse.move(300, 300);
  await expect.poll(() => apart(page)).toBe(false);
});

test("`expanded` works when it is switched @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save");
  const set = (expanded: boolean) =>
    page.evaluate((expanded) => {
      const { __STORYBOOK_PREVIEW__: preview } = window as unknown as { __STORYBOOK_PREVIEW__: { channel: { emit: (name: string, data: unknown) => void } } };
      preview.channel.emit("updateStoryArgs", { storyId: "feedback-toast--stack", updatedArgs: { expanded } });
    }, expanded);
  await set(true);
  await expect.poll(() => apart(page)).toBe(true);
  await set(false);
  await expect.poll(() => apart(page)).toBe(false);
});

test("a window made narrower cuts a taller covered toast off anew @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save many", "Save");
  /** How far the covered one shows below the front one, in px. */
  const below = async () => {
    await still(page);
    return toasts(page).evaluateAll(([behind, front]) => {
      const cut = /inset\(\S+ \S+ (\S+)px\)/.exec(getComputedStyle(behind!).clipPath);
      const scale = Number(getComputedStyle(behind!).scale);
      return behind!.getBoundingClientRect().bottom - Number(cut?.[1] ?? 0) * scale - front!.getBoundingClientRect().bottom;
    });
  };
  expect(await below()).toBeLessThan(0);
  await page.setViewportSize({ width: 320, height: 800 });
  await expect.poll(below).toBeLessThan(0);
});

test("another library's modal opens the pile, and closes it as it goes @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save", "Save", "Save");
  await page.evaluate(() => {
    const dialog = document.createElement("dialog");
    dialog.id = "other";
    document.body.append(dialog);
    dialog.showModal();
  });
  await expect.poll(() => apart(page)).toBe(true);
  await page.evaluate(() => (document.getElementById("other") as HTMLDialogElement).close());
  await expect.poll(() => apart(page)).toBe(false);
});

test("a long toast behind a short one gives a low window nothing to scroll to @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page);
  await press(page, "Save many", "Save");
  await still(page);
  // As long as a message gets.
  await toasts(page).first().evaluate((toast) => {
    const text = [...toast.querySelectorAll("*")].find((el) => el.childElementCount === 0 && el.textContent!.startsWith("Three of"))!;
    text.textContent = text.textContent!.repeat(3);
  });
  await expect
    .poll(() =>
      region(page).evaluate((el) => {
        el.scrollTop = 1000;
        return el.scrollTop;
      }),
    )
    .toBe(0);
});

test("a toast raised past the window's edge does not carry the others along @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 500 });
  await open(page);
  await press(page, ...Array<string>(12).fill("Fail"));
  await toasts(page).first().getByRole("button").focus();
  await expect(toasts(page).first()).toBeInViewport({ ratio: 1 });
});

test("the picture of a toast does not start an app's custom element again @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save");
  const made = await toasts(page).evaluate(async (toast) => {
    let made = 0;
    customElements.define("app-badge", class extends HTMLElement { constructor() { super(); made++; } });
    toast.firstElementChild!.append(document.createElement("app-badge"));
    toast.querySelector<HTMLElement>("[data-psi-toast-dismiss]")!.click();
    await new Promise(requestAnimationFrame);
    if (!document.querySelector("[data-psi-toast-leaving] > *")) throw new Error("no picture");
    return made;
  });
  expect(made).toBe(1);
});
