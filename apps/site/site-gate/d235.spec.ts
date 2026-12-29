import { readFileSync } from "node:fs";
import { test, expect, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { deriveTheme, parsePrompt } from "@handamade/psi-tokens/generate";

import { BASE, runAxe } from "./helpers";

/** D235: a theme that spreads from its button, the three names, the crossing and the colour that travels. */

const pair = deriveTheme(parsePrompt("midnight fintech, confident and calm"));
const brand = { vector: pair.vector, caches: { light: pair.light.customProperties, dark: pair.dark.customProperties } };
const names = (page: Page) => page.locator("header.site-header").getByRole("navigation", { name: "Portfolio, Psi and Lab" });
const root = (page: Page) => page.locator("html");

test.describe("a theme arrives like light", () => {
  const pick = async (page: Page, was: string, next: string) => {
    await page.getByRole("button", { name: `Colour mode: ${was}` }).click();
    await page.getByRole("menuitemradio", { name: next }).click();
  };
  const circle = (page: Page) =>
    page.evaluate(() => {
      const a = document.getAnimations().find((x) => (x as CSSAnimation).animationName === "site-spread");
      return a ? { rate: a.playbackRate, at: Number(a.currentTime) } : null;
    });
  /** Slow enough to press again halfway, whatever the machine is doing. */
  const slowly = (page: Page) => page.addStyleTag({ content: ":root { --psi-duration-600: 6s !important; }" });

  test.beforeEach(({ page }) => page.emulateMedia({ colorScheme: "light" }));

  test("from the button that was pressed, and the page is as it was after", async ({ page }) => {
    await page.goto(`${BASE}/docs/components/button/`, { waitUntil: "networkidle" });
    await slowly(page);
    const main = page.locator("main#main");
    await main.evaluate((el) => el.scrollTo(0, 400));
    const box = (await page.getByRole("button", { name: "Colour mode: system" }).boundingBox())!;
    await pick(page, "system", "Dark");
    await expect.poll(() => circle(page)).not.toBeNull();
    const middle = await page.evaluate(() => ["x", "y"].map((k) => parseFloat(document.documentElement.style.getPropertyValue(`--site-spread-${k}`))));
    expect(middle).toEqual([box.x + box.width / 2, box.y + box.height / 2]);
    await expect(root(page)).toHaveAttribute("data-psi-theme", "dark");
    await expect(page.getByRole("button", { name: "Colour mode: dark" })).toBeFocused();
    expect(await main.evaluate((el) => el.scrollTop)).toBe(400);
  });

  /** As a hand does it: a locator's click waits until the page itself can be hit. */
  const press = async (page: Page, target: Locator) => {
    const box = (await target.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  test("a second press halfway turns it back, and a third forward again", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await slowly(page);
    await page.getByRole("button", { name: "Menu" }).click();
    const segment = (name: string) => page.getByRole("dialog").getByRole("radio", { name });
    const stored = () => page.evaluate(() => localStorage.getItem("psi-theme"));
    await segment("Dark").click();
    // Far enough out that the way back can be seen.
    await expect.poll(async () => (await circle(page))?.at ?? 0).toBeGreaterThan(1500);
    await press(page, segment("Light"));
    await expect.poll(async () => (await circle(page))?.rate).toBe(-1);
    expect(await stored(), "the choice is kept at once").toBe("light");
    await expect(segment("Light")).toBeChecked();
    await press(page, segment("Dark"));
    await expect.poll(async () => (await circle(page))?.rate).toBe(1);
    await press(page, segment("Light"));
    await expect(root(page)).toHaveAttribute("data-psi-theme", "light", { timeout: 10_000 });
    await expect.poll(() => circle(page)).toBeNull();
    expect(await stored()).toBe("light");
  });

  test("the new colours are whole from the first frame, and the old ones when it is turned back", async ({ page }) => {
    await page.addInitScript(() => {
      const fading: string[] = [];
      Object.assign(window, { fading });
      new MutationObserver(() => {
        const n = document.getAnimations().filter((a) => a instanceof CSSTransition && /color/.test(a.transitionProperty)).length;
        fading.push(`${document.documentElement.dataset.psiTheme} ${n}`);
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-psi-theme"] });
    });
    await page.goto(`${BASE}/docs/components/button/`, { waitUntil: "networkidle" });
    await slowly(page);
    await page.evaluate("fading.length = 0");
    await pick(page, "system", "Dark");
    // Far enough out that the way back can be seen.
    await expect.poll(async () => (await circle(page))?.at ?? 0).toBeGreaterThan(1500);
    // With the pointer: the button, then the menu it opens, both under the picture of the page.
    await press(page, page.getByRole("button", { name: "Colour mode: dark" }));
    await press(page, page.getByRole("menuitemradio", { name: "Light" }));
    await expect.poll(async () => (await circle(page))?.rate).toBe(-1);
    await expect(root(page)).toHaveAttribute("data-psi-theme", "light", { timeout: 10_000 });
    expect(await page.evaluate("fading")).toEqual(["dark 0", "light 0"]);
  });

  test("a press anywhere else ends it, and is not lost", async ({ page }) => {
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await slowly(page);
    await pick(page, "system", "Dark");
    await expect.poll(() => circle(page)).not.toBeNull();
    await press(page, page.getByRole("button", { name: "Search", exact: true }));
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await circle(page)).toBeNull();
    await page.keyboard.press("Escape");
    await pick(page, "dark", "Light");
    await expect.poll(() => circle(page)).not.toBeNull();
    await press(page, page.locator("header.site-header").getByRole("link", { name: "Components" }));
    await page.waitForURL(`${BASE}/docs/components/`);
  });

  test("the wheel ends it, and leaves nothing on the page", async ({ page }) => {
    await page.goto(`${BASE}/docs/components/button/`, { waitUntil: "networkidle" });
    await slowly(page);
    await pick(page, "system", "Dark");
    await expect.poll(() => circle(page)).not.toBeNull();
    await page.mouse.move(700, 500);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => circle(page)).toBeNull();
    await expect(root(page)).toHaveAttribute("data-psi-theme", "dark");
    expect(await root(page).evaluate((el) => el.style.cssText)).not.toContain("--site-spread");
    await page.mouse.wheel(0, 100);
    await expect.poll(() => page.locator("main#main").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  });

  test("a change that comes before the browser has painted the last one is the one that stays", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.addInitScript(() => {
      localStorage.setItem("psi-theme", "light");
      // The browser's own order, slowed: a skipped transition still runs its callback.
      document.startViewTransition = ((paint: () => void) => {
        const later = new Promise<void>((done) => setTimeout(() => (paint(), done()), 300));
        return { ready: later, finished: later, updateCallbackDone: later, skipTransition() {} };
      }) as never;
    });
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await pick(page, "light", "System");
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForTimeout(600);
    await expect(root(page)).toHaveAttribute("data-psi-theme", "light");
  });

  test("keys work while it runs", async ({ page }) => {
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await slowly(page);
    await pick(page, "system", "Dark");
    await expect.poll(() => circle(page)).not.toBeNull();
    await page.keyboard.press("ControlOrMeta+k");
    await page.keyboard.type("but");
    await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe("but");
    expect(await circle(page)).not.toBeNull();
  });

  test("at once under less motion, and when the system changes", async ({ page }) => {
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await slowly(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(root(page)).toHaveAttribute("data-psi-theme", "dark");
    expect(await circle(page)).toBeNull();
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await pick(page, "system", "Light");
    expect(await root(page).getAttribute("data-psi-theme")).toBe("light");
    expect(await circle(page)).toBeNull();
  });

  test("at once in a browser without view transitions", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Document.prototype, "startViewTransition", { value: undefined }));
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await pick(page, "system", "Dark");
    expect(await root(page).getAttribute("data-psi-theme")).toBe("dark");
  });

  test("from the segment in the Menu drawer", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await slowly(page);
    await page.getByRole("button", { name: "Menu" }).click();
    const dark = page.getByRole("dialog").getByRole("radio", { name: "Dark" });
    await dark.click();
    await expect.poll(() => circle(page)).not.toBeNull();
    const box = (await dark.boundingBox())!;
    const x = await page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue("--site-spread-x")));
    expect(Math.abs(x - (box.x + box.width / 2))).toBeLessThan(1);
  });

  test("a framed example changes in the same step as its page, a visitor's brand too", async ({ page }) => {
    await page.addInitScript((b) => localStorage.setItem("psi-brand", JSON.stringify(b)), brand);
    await page.goto(`${BASE}/docs/components/app-shell/`, { waitUntil: "networkidle" });
    const frame = page.locator("iframe[data-follows-page]").first();
    await frame.scrollIntoViewIfNeeded();
    const inside = page.frameLocator("iframe[data-follows-page]").first().locator("html");
    await expect(inside).toHaveAttribute("data-psi-theme", "light");
    // Both are read in the step that changes the page.
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      window.addEventListener("psi-site:mode", () => {
        const framed = document.querySelector<HTMLIFrameElement>("iframe[data-follows-page]")!.contentDocument!.documentElement;
        for (const el of [document.documentElement, framed]) seen.push(`${el.dataset.psiTheme} ${el.style.getPropertyValue("--psi-bg-primary")}`);
      });
    });
    await pick(page, "system", "Dark");
    const want = `dark ${brand.caches.dark["--psi-bg-primary"]}`;
    await expect.poll(() => page.evaluate("window.seen")).toEqual([want, want]);
  });

  test("a brand derived in the console spreads from its button, and reset does too", async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await slowly(page);
    await page.getByLabel("Brand brief").fill("midnight fintech, confident and calm");
    await page.getByRole("button", { name: "derive" }).click();
    await expect.poll(() => circle(page)).not.toBeNull();
    await expect(root(page)).toHaveAttribute("data-psi-theme", "dark");
    await expect(root(page)).toHaveAttribute("data-psi-custom");
    await page.getByRole("button", { name: "reset" }).focus();
    await page.keyboard.press("Enter");
    await expect(root(page)).not.toHaveAttribute("data-psi-custom");
    await expect.poll(async () => (await circle(page))?.rate).toBe(1);
    expect((await circle(page))!.at, "a circle of its own").toBeLessThan(3000);
  });
});

test.describe("the same three names", () => {
  for (const path of ["/", "/docs/", "/docs/components/button/", "/docs/explore/", "/404.html"]) {
    test(`last in the header of ${path}, with a mark on Psi`, async ({ page }) => {
      for (const width of [1440, 960]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
        await expect(names(page).getByRole("link")).toHaveText(["Portfolio", "Psi", "Lab"]);
        await expect(names(page).locator("[aria-current]")).toHaveText("Psi");
        const header = await page.locator("header.site-header").evaluate((el) => {
          const boxes = [...el.querySelectorAll("a, button")].filter((x) => !x.closest("[popover]")).map((x) => x.getBoundingClientRect());
          const over = boxes.some((a, i) => boxes.some((b, j) => i < j && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom && b.top < a.bottom));
          return { over, height: el.getBoundingClientRect().height, last: el.querySelector(".site-names li:last-child a")!.getBoundingClientRect().right === Math.max(...boxes.map((b) => b.right)) };
        });
        expect(header, `${width}`).toEqual({ over: false, height: 48, last: true });
      }
    });
  }

  test("in the Menu below 960px, and nowhere at the bottom of the page", async ({ page }) => {
    await page.setViewportSize({ width: 959, height: 900 });
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await expect(names(page)).toBeHidden();
    await expect(page.locator(".site-footer").getByText(/Portfolio|Lab/)).toHaveCount(0);
    await page.getByRole("button", { name: "Menu" }).click();
    const list = page.getByRole("dialog").getByRole("navigation", { name: "Portfolio, Psi and Lab" });
    await expect(list.getByRole("link")).toHaveText(["Portfolio", "Psi", "Lab"]);
    await expect(list.locator("[aria-current]")).toHaveText("Psi");
    expect(await runAxe(page)).toEqual([]);
  });
});

test.describe("the crossing, and the colour that travels", () => {
  const standIn = readFileSync(new URL("../crossing-trial/lab.html", import.meta.url), "utf8");

  /** The lab's address, answered by the stand-in. Returns what its server was asked for. */
  async function lab(context: BrowserContext, { page = standIn, held }: { page?: string; held?: Promise<void> } = {}) {
    const asked: string[] = [];
    await context.route("https://lab.kurkin.de/**", async (route) => {
      asked.push(`${route.request().url()} ${route.request().headers().referer ?? ""}`);
      await held;
      await route.fulfill({ contentType: "text/html", body: page });
    });
    return asked;
  }
  const covered = (page: Page) => page.locator(".site-cover");
  /** What the page says of its cover as it goes: "on", "whole" with its box, "off". Playwright lets a test read
   * nothing from a page while a navigation is under way, but it does pass on the console. */
  async function reports(page: Page) {
    const said: string[] = [];
    page.on("console", (m) => m.text().startsWith("cover ") && said.push(m.text().slice(6)));
    await page.addInitScript(() => {
      const say = (what: string) => console.log(`cover ${what}`);
      const is = (n: Node) => n instanceof HTMLElement && n.className === "site-cover";
      new MutationObserver((all) => {
        for (const { addedNodes, removedNodes } of all) {
          for (const n of addedNodes) if (is(n)) say("on");
          for (const n of removedNodes) if (is(n)) say("off");
        }
      }).observe(document, { subtree: true, childList: true });
      addEventListener("animationend", (e) => {
        const el = e.target as HTMLElement;
        if (e.animationName !== "site-cover") return;
        const { width, height } = el.getBoundingClientRect();
        say(`whole ${width}x${height} from ${["x", "y"].map((k) => parseFloat(el.style.getPropertyValue(`--site-mark-${k}`)))} ${el.matches(":popover-open") ? "on top" : ""}`);
      });
    });
    return said;
  }
  const animations = (page: Page) => page.evaluate(() => (window as never as { ran: string[] }).ran);
  const listen = (context: BrowserContext) =>
    context.addInitScript(() => {
      const ran: string[] = [];
      Object.assign(window, { ran });
      addEventListener("animationstart", (e) => ran.push(e.animationName), true);
    });

  test("covers this page from the name, opens the next one covered, and leaves no trace in the address", async ({ page, context }) => {
    let answer = () => {};
    await listen(context);
    const said = await reports(page);
    await lab(context, { held: new Promise<void>((done) => (answer = done)) });
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    const link = names(page).getByRole("link", { name: "Lab" });
    const box = (await link.boundingBox())!;
    await link.click({ noWaitAfter: true });
    await expect.poll(() => said).toEqual(["on", `whole 1440x900 from ${box.x},${box.y + box.height - 2} on top`]);
    answer();
    await page.waitForURL("https://lab.kurkin.de/");
    await expect.poll(() => animations(page)).toEqual(["uncover"]);
    await expect(root(page)).not.toHaveAttribute("data-cover");
  });

  test("opens Psi covered from another site, and shrinks to its name", async ({ page, context }) => {
    await listen(context);
    await page.addInitScript(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => {
        const { dataset, style } = document.documentElement;
        const now = [dataset.siteCover, style.getPropertyValue("--site-cover"), style.getPropertyValue("--site-mark-x")].join(" ");
        if (seen.at(-1) !== now) seen.push(now);
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-site-cover"] });
    });
    await page.goto(`${BASE}/docs/#from=lab&cover=ff7846`);
    expect(page.url()).toBe(`${BASE}/docs/`);
    await expect.poll(() => animations(page)).toContain("site-uncover");
    await expect(root(page)).not.toHaveAttribute("data-site-cover");
    const x = (await names(page).getByRole("link", { name: "Psi" }).boundingBox())!.x;
    const seen = await page.evaluate<string[]>("window.seen");
    expect(seen).toContain("whole #ff7846 ");
    const going = seen.find((s) => s.startsWith("going"))!;
    expect(going).toMatch(/^going #ff7846 /);
    // The page's own face may arrive between the two and move the name by part of a pixel.
    expect(Math.abs(parseFloat(going.split(" ")[2]!) - x)).toBeLessThan(2);
    await page.reload();
    expect(await animations(page), "not again after a reload").not.toContain("site-uncover");
  });

  test("on a phone it shrinks to the Menu button", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      new MutationObserver(() => {
        const { dataset, style } = document.documentElement;
        if (dataset.siteCover === "going") Object.assign(window, { x: parseFloat(style.getPropertyValue("--site-mark-x")) });
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-site-cover"] });
    });
    await page.goto(`${BASE}/#from=portfolio&cover=ff7846`);
    await expect.poll(() => page.evaluate("window.x")).toBe((await page.getByRole("button", { name: "Menu" }).boundingBox())!.x);
  });

  for (const [what, after] of [
    ["a colour that is not one", "from=lab&cover=red"],
    ["markup", "from=lab&cover=%3Cimg%20src%3Dx%3E"],
    ["a site that is not one of the three", "from=evil&cover=ff7846"],
    ["no colour", "from=lab"],
  ]) {
    test(`opens Psi as always for ${what}`, async ({ page }) => {
      await page.goto(`${BASE}/docs/#${after}`, { waitUntil: "networkidle" });
      expect(page.url()).toBe(`${BASE}/docs/`);
      await expect(root(page)).not.toHaveAttribute("data-site-cover");
      expect(await root(page).evaluate((el) => el.style.getPropertyValue("--site-cover"))).toBe("");
    });
  }

  test("leaves an anchor in the address alone, and takes no colour from a link", async ({ page }) => {
    await page.goto(`${BASE}/docs/#start-here`);
    expect(page.url()).toBe(`${BASE}/docs/#start-here`);
    await page.goto(`${BASE}/docs/#from=lab&cover=ff7846&hue=20&chroma=vivid&radius=8&theme=dark`, { waitUntil: "networkidle" });
    expect(await page.evaluate(() => [localStorage.getItem("psi-brand"), localStorage.getItem("psi-theme")])).toEqual([null, null]);
    await expect(root(page)).not.toHaveAttribute("data-psi-custom");
  });

  test("Back shows the page, not the cover", async ({ playwright }) => {
    // Playwright turns off the cache that Back shows a page from, and with it what this is about.
    const browser = await playwright.chromium.launch({ channel: "chromium", ignoreDefaultArgs: ["--disable-back-forward-cache"] });
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.addInitScript(() => addEventListener("pageshow", (e) => (document.documentElement.dataset.kept = String(e.persisted))));
    await lab(context);
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await names(page).getByRole("link", { name: "Lab" }).click();
    await page.waitForURL("https://lab.kurkin.de/");
    // Playwright's own goBack waits for a load that a kept page does not have. In a task of its own, so the
    // page has answered before it leaves: a page that goes back at once may be gone before its answer is out.
    await page.evaluate(() => { setTimeout(() => history.back()); });
    await expect.poll(() => page.evaluate(() => `${location.pathname} ${document.documentElement.dataset.kept}`).catch(() => "")).toBe("/docs/ true");
    expect(await page.evaluate(() => [document.querySelectorAll(".site-cover").length, document.documentElement.dataset.siteCover ?? "none"])).toEqual([0, "none"]);
    await browser.close();
  });

  test("Escape and four seconds without an answer each bring the page back, and a double click is one", async ({ page, context }) => {
    const said = await reports(page);
    await lab(context, { held: new Promise(() => {}) });
    await page.goto(`${BASE}/docs/`, { waitUntil: "load" });
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
    const at = (await names(page).getByRole("link", { name: "Lab" }).boundingBox())!;
    for (const back of [() => page.keyboard.press("Escape"), () => {}]) {
      said.length = 0;
      await page.mouse.dblclick(at.x + 5, at.y + 5);
      await expect.poll(() => said.at(-1)).toMatch(/^whole/);
      expect(said).toHaveLength(2);
      await back();
      await expect.poll(() => said.at(-1), { timeout: 8000 }).toBe("off");
    }
    expect(page.url()).toBe(`${BASE}/docs/`);
  });

  test("in Safari's engine, which stops drawing the old page at the click, a name is a plain link", async ({ page, context }) => {
    const said = await reports(page);
    await page.addInitScript(() => Object.defineProperty(navigator, "vendor", { get: () => "Apple Computer, Inc." }));
    await listen(context);
    await lab(context);
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await names(page).getByRole("link", { name: "Lab" }).click();
    await page.waitForURL("https://lab.kurkin.de/");
    expect(await animations(page)).toEqual([]);
    expect(said).toEqual([]);
  });

  test("a modified click opens a plain tab with the colour, and covers nothing", async ({ page, context }) => {
    const asked = await lab(context);
    await page.addInitScript((b) => {
      localStorage.setItem("psi-brand", JSON.stringify(b));
      localStorage.setItem("psi-theme", "light");
    }, brand);
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    const [tab] = await Promise.all([context.waitForEvent("page"), names(page).getByRole("link", { name: "Lab" }).click({ modifiers: ["ControlOrMeta"] })]);
    await expect(covered(page)).toHaveCount(0);
    await expect(tab.locator("#came")).toHaveText("theme=light, hue=260, chroma=calm, radius=4, accent=698eca");
    expect(tab.url()).toBe("https://lab.kurkin.de/");
    await expect(root(tab)).not.toHaveAttribute("data-cover");
    // No server saw it: neither in the address asked for nor in the page it came from.
    expect(asked).toHaveLength(1);
    expect(asked[0]).not.toMatch(/#|hue|accent|698eca/);
    expect(await context.cookies()).toEqual([]);
  });

  test("the lab ignores each value that is not valid, and keeps the rest", async ({ page, context }) => {
    await lab(context);
    const came = async (after: string) => {
      await page.evaluate(() => sessionStorage.clear()).catch(() => {});
      await page.goto("about:blank");
      await page.goto(`https://lab.kurkin.de/#${after}`);
      return page.locator("#came").textContent();
    };
    expect(await came("theme=neon&accent=698eca")).toBe("accent=698eca");
    expect(await came("hue=260&chroma=calm&radius=4")).toBe("hue=260, chroma=calm, radius=4");
    expect(await came("hue=360&chroma=calm&radius=4")).toBe("nothing");
    expect(await came("hue=1e2&chroma=calm&radius=4")).toBe("nothing");
    expect(await came("hue=260&chroma=loud&radius=4")).toBe("nothing");
    expect(await came("accent=1a1a1a"), "unreadable on the lab's black").toBe("nothing");
    expect(await came("accent=url(x)")).toBe("nothing");
    await came("accent=698eca&from=psi&cover=4e72ac");
    for (const [after, then] of [["from=portfolio&cover=ff7846", "accent=698eca"], ["from=psi&cover=4e72ac", "nothing"]] as const) {
      await page.goto("about:blank");
      await page.goto(`https://lab.kurkin.de/#${after}`);
      await expect(page.locator("#came"), after).toHaveText(then);
    }
  });

  test("a site that does not know its half simply opens", async ({ page, context }) => {
    await lab(context, { page: "<!doctype html><title>Lab</title><h1>As it is today</h1>" });
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await names(page).getByRole("link", { name: "Lab" }).click();
    await expect(page.getByRole("heading", { name: "As it is today" })).toBeVisible();
  });

  test("the portfolio's link says nothing until its half is there", async ({ page }) => {
    await page.addInitScript((b) => localStorage.setItem("psi-brand", JSON.stringify(b)), brand);
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    const link = names(page).getByRole("link", { name: "Portfolio" });
    await link.focus();
    await expect(link).toHaveAttribute("href", "https://kurkin.de/");
  });

  test("plain links under less motion, with the colour and without a cover", async ({ page, context }) => {
    await lab(context);
    await listen(context);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("psi-theme", "dark"));
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await names(page).getByRole("link", { name: "Lab" }).click();
    await expect(page.locator("#came")).toHaveText("theme=dark");
    expect(await animations(page)).toEqual([]);
    await page.goto(`${BASE}/docs/#from=lab&cover=ff7846`, { waitUntil: "networkidle" });
    expect(await animations(page)).not.toContain("site-uncover");
  });

  test("plain links without JavaScript", async ({ browser }) => {
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE}/docs/#from=lab&cover=ff7846`);
    const hrefs = await names(page).getByRole("link").all();
    expect(await Promise.all(hrefs.map((a) => a.getAttribute("href")))).toEqual(["https://kurkin.de/", "/", "https://lab.kurkin.de/"]);
    await expect(root(page)).not.toHaveAttribute("data-site-cover");
    await page.close();
  });

  test("from the Menu drawer the cover is over the drawer too", async ({ page, context }) => {
    const said = await reports(page);
    await lab(context, { held: new Promise(() => {}) });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Menu" }).click();
    await page.evaluate(() => addEventListener("click", (e) => console.log(`cover pressed ${(e.target as Element).className}`), true));
    const at = (await page.getByRole("dialog").getByRole("link", { name: "Portfolio" }).boundingBox())!;
    await page.getByRole("dialog").getByRole("link", { name: "Lab" }).click({ noWaitAfter: true });
    await expect.poll(() => said.at(-1)).toMatch(/^whole 390x844 .* on top$/);
    await page.mouse.click(at.x + 5, at.y + 5);
    await expect.poll(() => said.at(-1), "nothing under the cover takes a press").toBe("pressed site-cover");
  });
});
