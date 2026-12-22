import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D176 — the layout of Banner and InlineAlert, the space between the blocks of
 * a message, long strings, ScrollRegion, and forced colours. jsdom does no
 * layout, so all of it is measured here. Focus is in
 * message-focus.interaction.spec.ts. No screenshots. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;
const open = (page: Page, id: string) => page.goto(story(id), { waitUntil: "networkidle" });

const ALERT = "[data-psi-inline-alert]";
const BANNER = "[data-psi-banner]";
const BODY = "[data-psi-message-body]";

/** The message's parts, relative to its root's top left corner. */
const parts = (page: Page, root: string) =>
  page.evaluate(
    ([root, BODY]) => {
      const el = document.querySelector<HTMLElement>(root)!;
      const o = el.getBoundingClientRect();
      const box = (e: Element | null | undefined) => {
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return { left: r.left - o.left, right: r.right - o.left, top: r.top - o.top, bottom: r.bottom - o.top, mid: (r.top + r.bottom) / 2 - o.top };
      };
      const body = el.querySelector(BODY)!;
      const action = body.nextElementSibling?.firstElementChild;
      const label = document.createRange();
      if (action) label.selectNodeContents(action);
      return {
        root: box(el)!,
        body: box(body)!,
        icon: box(el.firstElementChild)!,
        action: box(action),
        label: action ? box({ getBoundingClientRect: () => label.getBoundingClientRect() } as Element) : null,
        dismiss: box([...el.children].find((c) => c.matches("button"))),
      };
    },
    [root, BODY],
  );

/** Give the story's own wrapper a width, as a column on a page would. */
const width = (page: Page, root: string, px: number) =>
  page.evaluate(
    ([root, px]) => {
      const wrap = document.querySelector<HTMLElement>(root as string)!.parentElement!;
      wrap.style.maxWidth = "none";
      wrap.style.width = `${px}px`;
    },
    [root, px],
  );

for (const [name, id, root] of [
  ["Banner", "feedback-banner--with-action-and-dismiss", BANNER],
  ["InlineAlert", "feedback-inlinealert--with-action", ALERT],
] as const) {
  test(`${name}: from 480px the action is on the first line, below it under the message @interaction`, async ({ page }) => {
    await open(page, id);
    for (const px of [900, 480]) {
      await width(page, root, px);
      const p = await parts(page, root);
      expect(p.root.right).toBeCloseTo(px, 0);
      expect(p.action!.left, `${px}`).toBeGreaterThan(p.body.right);
      // The first line of text is 20px and starts at the body's top.
      expect(p.action!.mid, `${px}`).toBeCloseTo(p.body.top + 10, 0);
      expect(p.icon.mid).toBeCloseTo(p.body.top + 10, 0);
      if (p.dismiss) expect(p.dismiss.mid).toBeCloseTo(p.body.top + 10, 0);
    }
    for (const px of [479, 320]) {
      await width(page, root, px);
      const p = await parts(page, root);
      expect(p.action!.top - p.body.bottom, `${px}`).toBeCloseTo(8, 0);
      expect(p.label!.left, `${px}`).toBeCloseTo(p.body.left, 0);
      if (p.dismiss) {
        expect(p.dismiss.mid).toBeCloseTo(p.body.top + 10, 0);
        expect(p.dismiss.right).toBeCloseTo(p.root.right - 6, 0);
      }
    }
  });

  test(`${name}: an action of any height is centred, and a message with one is no taller @interaction`, async ({ page }) => {
    await open(page, id);
    await width(page, root, 900);
    const heights: number[] = [];
    for (const px of [24, 32, 40]) {
      await page.evaluate(
        ([root, BODY, px]) => {
          const b = document.querySelector<HTMLElement>(`${root} ${BODY} + div > button`)!;
          b.style.height = `${px}px`;
        },
        [root, BODY, px] as const,
      );
      const p = await parts(page, root);
      expect(p.action!.bottom - p.action!.top).toBeCloseTo(px, 0);
      expect(p.action!.mid, `${px}`).toBeCloseTo(p.body.top + 10, 0);
      expect(p.action!.top).toBeGreaterThanOrEqual(0);
      heights.push(p.root.bottom);
    }
    // Title and message are a line each: 40px in 12px of padding.
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBeCloseTo(64 + (name === "InlineAlert" ? 2 : 0), 0);
  });

  test(`${name}: mirrors in right-to-left @interaction`, async ({ page }) => {
    await open(page, id);
    await page.evaluate(() => (document.documentElement.dir = "rtl"));
    await width(page, root, 900);
    let p = await parts(page, root);
    expect(p.action!.right).toBeLessThan(p.body.left);
    await width(page, root, 360);
    p = await parts(page, root);
    expect(p.label!.right).toBeCloseTo(p.body.right, 0);
  });

  test(`${name}: a ghost action lines up by its label, any other by its box @interaction`, async ({ page }) => {
    await open(page, id);
    const border = name === "InlineAlert" ? 1 : 0;
    const as = (variant: string) =>
      page.evaluate(
        ([root, BODY, variant]) => document.querySelector(`${root} ${BODY} + div > button`)!.setAttribute("data-variant", variant),
        [root, BODY, variant],
      );
    for (const variant of ["ghost", "neutral", "outline"]) {
      await as(variant);
      const edge = variant === "ghost" ? "label" : "action";
      await width(page, root, 360);
      let p = await parts(page, root);
      expect(p[edge]!.left, variant).toBeCloseTo(p.body.left, 0);
      await width(page, root, 900);
      p = await parts(page, root);
      // The box keeps its distance from the message, whichever edge lines up.
      expect(p.action!.left - p.body.right, variant).toBeCloseTo(12, 0);
      if (p.dismiss) expect(p.dismiss.left - p.action!.right, variant).toBeCloseTo(12, 0);
      else expect(p.root.right - p[edge]!.right, variant).toBeCloseTo(16 + border, 0);
      // The ring is 4px outside the box, and stays inside the message.
      expect(p.root.right - p.action!.right).toBeGreaterThanOrEqual(4);
    }
  });

  test(`${name}: keeps its width in a flex row and in a column that fits its content @interaction`, async ({ page }) => {
    await open(page, id);
    for (const css of ["display:flex", "display:flex;flex-direction:column;align-items:flex-start", "display:inline-block"]) {
      await page.evaluate(
        ([root, css]) => {
          document.querySelector<HTMLElement>(root)!.parentElement!.style.cssText = css;
        },
        [root, css] as const,
      );
      expect((await parts(page, root)).root.right, css).toBeGreaterThan(400);
    }
  });

  test(`${name}: beside something that wants the room, it keeps 120px for the message @interaction`, async ({ page }) => {
    await open(page, id);
    await page.evaluate((root) => {
      const wrap = document.querySelector<HTMLElement>(root)!.parentElement!;
      wrap.style.cssText = "display:flex;width:640px;max-width:none";
      wrap.insertAdjacentHTML("beforeend", "<div style='flex:0 0 560px'>x</div>");
    }, root);
    expect((await parts(page, root)).body.right - (await parts(page, root)).body.left).toBeCloseTo(120, 0);
  });

  test(`${name}: a wide action goes under the message, and several wrap, inside the box @interaction`, async ({ page }) => {
    await open(page, id);
    const layout = () =>
      page.evaluate(
        ([root, BODY]) => {
          const el = document.querySelector(root)!;
          const r = (e: Element) => e.getBoundingClientRect();
          const body = r(el.querySelector(BODY)!);
          const [a, b] = [...el.querySelectorAll(`${BODY} + div > button`)].map(r);
          const o = r(el);
          return { body: body.width, above: a.top - body.bottom, below: o.bottom - b.bottom, end: o.right - Math.max(a.right, b.right), sameRow: a.top === b.top, x: b.left - a.right, y: b.top - a.bottom };
        },
        [root, BODY],
      );
    await page.evaluate(
      ([root, BODY]) => {
        const a = document.querySelector<HTMLElement>(`${root} ${BODY} + div > button`)!;
        a.style.width = "180px";
        a.after(a.cloneNode(true));
      },
      [root, BODY],
    );
    await width(page, root, 900);
    expect((await layout()).above).toBeLessThan(0); // beside
    await width(page, root, 500);
    let l = await layout();
    expect(l.body).toBeGreaterThan(300);
    expect(l.above).toBeCloseTo(8, 0);
    expect(l.below).toBeGreaterThanOrEqual(6);
    expect([l.sameRow, l.x]).toEqual([true, 8]);
    await width(page, root, 320);
    l = await layout();
    expect(l.above).toBeCloseTo(8, 0);
    expect([l.sameRow, l.y]).toEqual([false, 8]);
    expect(l.end).toBeGreaterThanOrEqual(16);
  });

  test(`${name}: a string with no break point wraps @interaction`, async ({ page }) => {
    await open(page, id);
    await width(page, root, 512);
    await page.evaluate(
      ([root, BODY]) => {
        document.querySelector(`${root} ${BODY}`)!.lastChild!.textContent = "8".repeat(180);
      },
      [root, BODY],
    );
    const { scroll, client } = await page.evaluate((root) => {
      const el = document.querySelector(root)!;
      return { scroll: el.scrollWidth, client: el.clientWidth };
    }, root);
    expect(scroll).toBeLessThanOrEqual(client);
  });
}

test("blocks in a message are 8px apart, whatever they are @interaction", async ({ page }) => {
  await open(page, "feedback-inlinealert--with-mixed-blocks");
  const gaps = await page.evaluate((BODY) => {
    const body = document.querySelector(BODY)!;
    // A text's box is the font's height; its line is 20px around the middle.
    const [first, last] = [...body.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => {
        const range = document.createRange();
        range.selectNode(n);
        const t = range.getBoundingClientRect();
        return { top: (t.top + t.bottom) / 2 - 10, bottom: (t.top + t.bottom) / 2 + 10 };
      });
    const [ul, p] = [...body.querySelectorAll("ul, p")].map((e) => e.getBoundingClientRect());
    const b = body.getBoundingClientRect();
    return [first.top - b.top, ul.top - first.bottom, p.top - ul.bottom, last.top - p.bottom, b.bottom - last.bottom];
  }, BODY);
  // The font's box can be an odd number of px tall, so the line is known to half a px.
  for (const [i, px] of [0, 8, 8, 8, 0].entries()) expect(Math.abs(gaps[i] - px), `gap ${i}: ${gaps[i]}`).toBeLessThan(0.75);
});

test("the first block has nothing above it; after a title, a list has 8px and a paragraph none @interaction", async ({ page }) => {
  await open(page, "feedback-inlinealert--with-paragraphs");
  // The body as React renders it, with the message swapped for one block.
  const above = (html: string, withTitle: boolean) =>
    page.evaluate(
      ([BODY, html, withTitle]) => {
        const body = document.querySelector(BODY as string)!.cloneNode(true) as HTMLElement;
        const title = body.querySelector("strong")!;
        body.querySelectorAll("p").forEach((e) => e.remove());
        if (!withTitle) title.remove();
        body.insertAdjacentHTML("beforeend", html as string);
        document.querySelector(BODY as string)!.after(body);
        const from = withTitle ? title.getBoundingClientRect().bottom : body.getBoundingClientRect().top;
        const gap = body.lastElementChild!.getBoundingClientRect().top - from;
        body.remove();
        return gap;
      },
      [BODY, html, withTitle] as const,
    );
  expect(await above("<ul><li>a</li></ul>", true)).toBeCloseTo(8, 0);
  expect(await above("<div>a</div>", true)).toBeCloseTo(8, 0);
  expect(await above("<p>a</p>", true)).toBeCloseTo(0, 0);
  expect(await above("<ul><li>a</li></ul>", false)).toBeCloseTo(0, 0);
});

test("a ScrollRegion in a message: 320px, in line with the text, scrolled by keyboard, ring inside @interaction", async ({ page }) => {
  await open(page, "feedback-inlinealert--with-scroll-region");
  const region = page.getByRole("region", { name: "Numbers that were not added" });
  const box = (await region.boundingBox())!;
  expect(box.height).toBeCloseTo(320, 0);
  const lefts = await page.evaluate(() => {
    const r = document.querySelector<HTMLElement>("[data-psi-scroll-region]")!;
    return [r.firstElementChild!.getBoundingClientRect().left, r.parentElement!.getBoundingClientRect().left];
  });
  expect(lefts[0]).toBeCloseTo(lefts[1], 0);

  await page.keyboard.press("Tab");
  await expect(region).toBeFocused();
  const ring = await region.evaluate((e) => {
    const s = getComputedStyle(e);
    return [s.outlineStyle, s.outlineWidth, s.outlineOffset];
  });
  expect(ring).toEqual(["solid", "2px", "-2px"]);
  await page.keyboard.press("End");
  await expect.poll(() => region.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  // The count above it did not move.
  await expect(page.getByText("18 of 240 numbers were not added")).toBeInViewport();
});

test("a ScrollRegion is as tall as its content until then, and wraps a long string @interaction", async ({ page }) => {
  const size = () =>
    page.locator("[data-psi-scroll-region]").evaluate((e) => ({ h: e.getBoundingClientRect().height, over: e.scrollHeight - e.clientHeight, side: e.scrollWidth - e.clientWidth }));
  await open(page, "components-scrollregion--short");
  expect(await size()).toMatchObject({ over: 0, side: 0 });
  expect((await size()).h).toBeLessThan(120);
  await open(page, "components-scrollregion--own-height");
  expect((await size()).h).toBeCloseTo(120, 0);
  await open(page, "components-scrollregion--long-string");
  expect((await size()).side).toBe(0);
});

test("forced colours: Banner has an edge, and only there @interaction", async ({ page }) => {
  await open(page, "feedback-banner--neutral");
  const border = () => page.locator(BANNER).evaluate((e) => getComputedStyle(e).borderTopWidth);
  expect(await border()).toBe("0px");
  await page.emulateMedia({ forcedColors: "active" });
  expect(await border()).toBe("1px");
});

/** Field (D176): what fits must stay where it was, so compare with the rule off. */
const fieldBoxes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-psi-field], [data-psi-field] > *")].map((e) => {
      const r = e.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10);
    }),
  );

const LABEL = "[data-psi-field] > :is(label, legend, div)[id$='-label']";
const MESSAGE = "[data-psi-field] > :is(p, [data-psi-field-error])";

test("Field: wrapping long strings moves nothing that fits, in either label position @interaction", async ({ page }) => {
  // [story, the label, the message, the control's width]: the story's own, or a
  // sentence longer than any cap, or a control so narrow that the message is
  // what holds its column open.
  const sentence = "Which of the regional teams should receive the weekly summary of refused uploads by email";
  for (const [id, label, message, control] of [
    ["components-field--default"],
    ["components-field--label-start"],
    ["components-field--label-start", sentence, sentence],
    ["components-field--label-start", "Authentication for contractors", "Authentication required internationally", 36],
    ["components-field--control-width"],
    ["components-fieldstack--side-labels"],
    ["components-fieldstack--long-label"],
    ["components-fieldstack--labels-at-the-end"],
    ["components-fieldstack--wrapped-field"],
    ["components-toolbar--filter-form-with-a-field-in-error"],
  ] as [string, string?, string?, number?][]) {
    await open(page, id);
    await page.evaluate(
      ([LABEL, MESSAGE, label, message, control]) => {
        for (const e of label ? document.querySelectorAll(LABEL as string) : []) e.textContent = label as string;
        for (const e of message ? document.querySelectorAll(MESSAGE as string) : []) if (e.textContent) e.textContent = message as string;
        for (const e of control ? document.querySelectorAll<HTMLElement>("[data-psi-field] input") : []) e.style.width = `${control}px`;
      },
      [LABEL, MESSAGE, label, message, control] as const,
    );
    for (const px of [1200, 900, 520, 400, 300]) {
      await page.evaluate((px) => {
        document.querySelector<HTMLElement>("#storybook-root")!.style.width = `${px}px`;
      }, px);
      const now = await fieldBoxes(page);
      const off = await page.addStyleTag({
        content: `${LABEL}, ${MESSAGE} { overflow-wrap: normal !important; min-inline-size: auto !important; max-inline-size: none !important; }`,
      });
      expect(now.length).toBeGreaterThan(0);
      expect(await fieldBoxes(page), `${id} at ${px}px`).toEqual(now);
      await off.evaluate((e) => (e as Element).remove());
    }
  }
});

test("Field: a long string in the label or the message wraps, and the control keeps its width @interaction", async ({ page }) => {
  await open(page, "components-field--long-strings");
  // Not below 400px: there an input's own width is what a side label's row needs.
  for (const px of [900, 500, 400]) {
    const over = await page.evaluate((px) => {
      const wrap = document.querySelector<HTMLElement>("#storybook-root > div")!;
      wrap.style.inlineSize = `${px}px`;
      const end = wrap.getBoundingClientRect().right;
      return [...wrap.querySelectorAll("[data-psi-field]")].map((f) => ({
        over: Math.max(...[f, ...f.children].map((e) => Math.round(e.getBoundingClientRect().right - end))),
        input: f.querySelector("input")!.getBoundingClientRect().width,
        label: f.querySelector("label")!.scrollWidth - f.querySelector("label")!.clientWidth,
      }));
    }, px);
    expect(over).toHaveLength(3);
    for (const f of over) {
      expect(f.over, `${px}`).toBeLessThanOrEqual(0);
      expect(f.input, `${px}`).toBeGreaterThan(100);
      expect(f.label, `${px}`).toBeLessThanOrEqual(0);
    }
  }
});
