import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AppShell } from "./AppShell.js";
import { AppShellBanner } from "./AppShellBanner.js";

const shell = (focusKey?: string | null) =>
  render(
    <AppShell focusKey={focusKey} header={<header>Brand</header>} sidebar={<nav>n</nav>}>
      <input aria-label="Search" />
    </AppShell>,
  );
const header = () => screen.getByText("Brand").parentElement!;
/** False when the key was taken. */
const press = (init: KeyboardEventInit, from: Element = document.body) => fireEvent.keyDown(from, init);

describe("AppShell focusKey (D213)", () => {
  it("null leaves F6 and Shift+F6 to the browser", () => {
    shell(null);
    expect(press({ key: "F6" })).toBe(true);
    expect(press({ key: "F6", shiftKey: true })).toBe(true);
    expect(document.body).toHaveFocus();
  });

  it("another key goes on, with Shift it goes back, and F6 is free", () => {
    shell("Alt+P");
    expect(press({ key: "F6" })).toBe(true);
    // Option+P on a Mac types another letter.
    expect(press({ key: "π", code: "KeyP", altKey: true })).toBe(false);
    expect(header()).toHaveFocus();
    expect(press({ key: "∏", code: "KeyP", altKey: true, shiftKey: true })).toBe(false);
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("a key that types does nothing where someone types; F6 works there", () => {
    const { unmount } = shell("Alt+P");
    expect(press({ key: "p", altKey: true }, screen.getByRole("textbox"))).toBe(true);
    unmount();
    shell();
    expect(press({ key: "F6" }, screen.getByRole("textbox"))).toBe(false);
  });
});

describe("AppShell pageMaxWidth (D213)", () => {
  const page = () => screen.getByText("Page").parentElement!;
  const at = (pageMaxWidth?: number) => (
    <AppShell banner={<p>Banner</p>} pageMaxWidth={pageMaxWidth}>
      <p>Page</p>
    </AppShell>
  );

  it("puts the page, and not the banner, in a box of that width", () => {
    render(at(960));
    expect(page()).toHaveStyle({ maxInlineSize: "960px" });
    expect(page().parentElement).toBe(screen.getByRole("main"));
    expect(page()).not.toContainElement(screen.getByText("Banner"));
  });

  it("without it the page is main's own child, and Infinity keeps the box and its content", () => {
    const { rerender } = render(at());
    expect(page()).toBe(screen.getByRole("main"));
    rerender(at(960));
    const kept = screen.getByText("Page");
    rerender(at(Infinity));
    expect(screen.getByText("Page")).toBe(kept);
    expect(page()).not.toBe(screen.getByRole("main"));
    expect(page().style.maxInlineSize).toBe("");
    expect(page().className).toMatch(/pageWhole/);
  });
});

describe("AppShell stickyBanner (D213)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("marks main while a page's own banner is there, and not before or after", () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(40);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
    const at = (stale: boolean) => (
      <AppShell stickyBanner>
        <AppShellBanner>{stale && <p>Stale</p>}</AppShellBanner>
      </AppShell>
    );
    const { rerender } = render(at(false));
    const main = screen.getByRole("main");
    expect(main).not.toHaveAttribute("data-psi-banner-sticky");
    rerender(at(true));
    expect(main).toHaveAttribute("data-psi-banner-sticky");
    rerender(at(false));
    expect(main).not.toHaveAttribute("data-psi-banner-sticky");
  });
});
