import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Same rationale as theme.test.ts: batch act() synchronously in tests.
declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

import { SiteChrome } from "../chrome/SiteChrome";
import { MODE_KEY } from "../theme";
import { releaseVersion } from "virtual:psi-facts";

beforeEach(() => {
  localStorage.clear();
  // Every query reports no match, so the chrome renders narrow.
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      media: "",
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof matchMedia,
  );
  // jsdom has no <dialog> methods; the same stub packages/react/vitest.setup.ts uses.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

afterEach(() => {
  delete document.documentElement.dataset.psiTheme;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

/** No JSX here on purpose: apps/site's vitest include is `src/**\/*.test.ts`. */
function mount(node: ReturnType<typeof createElement>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  let root: Root;
  act(() => {
    root = createRoot(container);
    root.render(node);
  });
  return { container };
}

describe("SiteChrome", () => {
  it("links pages, never fragments", () => {
    const { container } = mount(createElement(SiteChrome));
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/docs/");
    expect(hrefs).toContain("/docs/components/");
    expect(hrefs.filter((h) => h?.includes("#"))).toEqual([]);
  });

  it.each<[string | undefined, string[]]>([
    ["/", []],
    ["/docs/", ["Docs:page"]],
    ["/docs/tokens/color/", ["Docs:true"]],
    ["/docs/components/", ["Components:page"]],
    ["/docs/components/button/", ["Components:true"]],
    ["/docs/explore/", ["Explore:page"]],
    [undefined, []],
  ])("the header and the phone bottom bar mark the section of %s (D209, D217)", (currentPath, expected) => {
    // On the server: below 960px the client leaves the header's page links out.
    const box = document.createElement("div");
    box.innerHTML = renderToString(createElement<{ currentPath?: string }>(SiteChrome, currentPath === undefined ? {} : { currentPath }));
    for (const nav of ['header nav[aria-label="Site"]', ".site-bottom-bar"]) {
      const marked = [...box.querySelectorAll(`${nav} [aria-current]`)];
      expect(marked.map((a) => `${a.textContent}:${a.getAttribute("aria-current")}`), nav).toEqual(expected);
    }
  });

  it("the header has no empty landmark where its page links are left out (D217)", () => {
    const { container } = mount(createElement(SiteChrome));
    expect(container.querySelector('header nav[aria-label="Site"]')).toBeNull();
    expect(container.querySelector(".site-bottom-bar a")).not.toBeNull();
  });

  it.each([["light", "sun"], ["dark", "moon"], [null, "monitor"]])(
    "the colour-mode button for %s draws the %s icon (D209)",
    (stored, icon) => {
      if (stored) localStorage.setItem(MODE_KEY, stored);
      const { container } = mount(createElement(SiteChrome));
      const button = container.querySelector('.site-header button[aria-label^="Colour mode"]')!;
      expect(button.querySelector("svg")!.getAttribute("data-psi-icon")).toBe(icon);
    },
  );

  it("System in the mode control clears a stored choice", () => {
    localStorage.setItem(MODE_KEY, "dark");
    const { container } = mount(createElement(SiteChrome));
    const system = [...container.querySelectorAll('[role="radio"]')].find((r) => r.textContent === "System")!;
    act(() => (system as HTMLElement).click());
    expect(localStorage.getItem(MODE_KEY)).toBeNull();
  });

  it("Menu opens the drawer, and the drawer holds the mode control and the links", () => {
    const { container } = mount(createElement(SiteChrome));
    const menu = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Menu"))!;
    act(() => menu.click());
    const dialog = document.querySelector("dialog[open]")!;
    expect(dialog).not.toBeNull();
    // The Changelog entry names the release, read from the build.
    expect(dialog.textContent).toContain(`Changelog (v${releaseVersion})`);
    expect(dialog.querySelector('[role="radiogroup"]')).not.toBeNull();
  });
});
