import { createRef } from "react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createPortal } from "react-dom";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Count } from "../Count/Count.js";
import { Tab } from "./Tab.js";
import { TabList } from "./TabList.js";
import { TabPanel } from "./TabPanel.js";
import { Tabs } from "./Tabs.js";

/** A router's link: it goes by itself, unless something prevented the press. */
const went = vi.fn();
function Link({ to, onClick, ...rest }: { to: string } & ComponentProps<"a">) {
  return (
    <a
      {...rest}
      href={to}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) went(to);
        event.preventDefault();
      }}
    />
  );
}

function setup(second: ReactElement, onValueChange = vi.fn()) {
  render(
    <Tabs value="all" onValueChange={onValueChange}>
      <TabList aria-label="Cards">
        <Tab value="all" href="/cards">All</Tab>
        {second}
      </TabList>
      <TabPanel value="all">All cards</TabPanel>
      <TabPanel value="blocked">Blocked cards</TabPanel>
    </Tabs>,
  );
  return { onValueChange, tab: screen.getByRole("tab", { name: /Blocked/ }) };
}

/** Fires a click and says whether the browser would follow the link. */
function press(el: Element, init: MouseEventInit = {}) {
  const event = createEvent.click(el, { button: 0, ...init });
  fireEvent(el, event);
  return !event.defaultPrevented;
}

afterEach(() => {
  went.mockClear();
  vi.restoreAllMocks();
});

describe("Tab as a link (D204)", () => {
  it.each([
    ["href", <Tab key="b" value="blocked" href="/cards/blocked">Blocked</Tab>],
    ["a router's link", <Tab key="b" value="blocked"><Link to="/cards/blocked">Blocked</Link></Tab>],
  ])("with %s is an anchor with the tab's role, wiring and address", (_how, second) => {
    const { tab } = setup(second);
    expect(tab.tagName).toBe("A");
    expect(tab).toHaveAttribute("href", "/cards/blocked");
    expect(tab).toHaveAttribute("aria-selected", "false");
    expect(tab).toHaveAttribute("tabindex", "-1");
    expect(document.getElementById(tab.getAttribute("aria-controls")!)).toHaveAttribute("aria-labelledby", tab.id);
  });

  it("a plain press selects, and does not follow the link", () => {
    const { tab, onValueChange } = setup(<Tab value="blocked" href="/cards/blocked">Blocked</Tab>);
    expect(press(tab)).toBe(false);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("blocked");
  });

  it("a router's link does not go by itself; its own onClick runs", () => {
    const own = vi.fn();
    const { tab, onValueChange } = setup(
      <Tab value="blocked"><Link to="/cards/blocked" onClick={own}>Blocked</Link></Tab>,
    );
    press(tab);
    expect(own).toHaveBeenCalledOnce();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("blocked");
    expect(went).not.toHaveBeenCalled();
  });

  it.each([{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }])("a press with %o is the browser's", (init) => {
    const { tab, onValueChange } = setup(<Tab value="blocked" href="/cards/blocked">Blocked</Tab>);
    expect(press(tab, init)).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("arrows, Enter and Space select", async () => {
    const { tab, onValueChange } = setup(<Tab value="blocked" href="/cards/blocked">Blocked</Tab>);
    screen.getByRole("tab", { name: "All" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith("blocked");
    await userEvent.keyboard(" ");
    expect(onValueChange).toHaveBeenCalledTimes(2);
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });

  it.each([
    ["href", <Tab key="b" value="blocked" disabled href="/cards/blocked">Blocked</Tab>],
    ["a router's link", <Tab key="b" value="blocked" disabled><Link to="/cards/blocked">Blocked</Link></Tab>],
  ])("disabled with %s has no address and selects nothing", async (_how, second) => {
    const { tab, onValueChange } = setup(second);
    expect(tab).toHaveAttribute("aria-disabled", "true");
    expect(tab).not.toHaveAttribute("href");
    await userEvent.click(tab);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(went).not.toHaveBeenCalled();
  });

  /** React Router's Link merges refs and drops the cleanup a ref returns, so
   * the ref is called with null instead. */
  function MergingLink({ to, ref, ...rest }: ComponentProps<"a"> & { to: string }) {
    return <a {...rest} href={to} ref={(el) => { if (typeof ref === "function") ref(el); }} />;
  }

  it.each([["passes its ref on", Link], ["merges refs", MergingLink]])("a focused router's link that %s keeps the focus while it is disabled, and after (D211)", (_how, Link) => {
    const list = (disabled: boolean) => (
      <Tabs value="all" onValueChange={() => {}}>
        <TabList aria-label="Cards">
          <Tab value="all">All</Tab>
          <Tab value="blocked" disabled={disabled}><Link to="/b">Blocked</Link></Tab>
        </TabList>
      </Tabs>
    );
    const { rerender } = render(<>{list(false)}<button>Other</button></>);
    const tab = () => screen.getByRole("tab", { name: "Blocked" });
    tab().focus();
    rerender(<>{list(true)}<button>Other</button></>);
    expect(tab()).toHaveAttribute("aria-disabled", "true");
    expect(tab()).toHaveFocus();
    rerender(<>{list(false)}<button>Other</button></>);
    expect(tab()).toHaveAttribute("href", "/b");
    expect(tab()).toHaveFocus();
    // It takes no focus that it did not have.
    screen.getByRole("button", { name: "Other" }).focus();
    rerender(<>{list(true)}<button>Other</button></>);
    expect(screen.getByRole("button", { name: "Other" })).toHaveFocus();
  });

  it("hands the tab stop on with the focus, so the list keeps one (D227)", () => {
    const list = (disabled: boolean) => (
      <Tabs value="all" onValueChange={() => {}}>
        <TabList aria-label="Cards">
          <Tab value="all">All</Tab>
          <Tab value="blocked" disabled={disabled}><Link to="/b">Blocked</Link></Tab>
        </TabList>
      </Tabs>
    );
    const { rerender } = render(list(true));
    screen.getByRole("tab", { name: "All" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Blocked" })).toHaveFocus();
    rerender(list(false));
    expect(screen.getByRole("tab", { name: "Blocked" })).toHaveFocus();
    expect(screen.getAllByRole("tab").map((tab) => tab.tabIndex)).toEqual([-1, 0]);
  });

  const stops = () => screen.getAllByRole("tab").filter((tab) => tab.tabIndex === 0).map((tab) => tab.textContent);

  it.each([["passes its ref on", Link], ["merges refs", MergingLink]])("the list keeps a tab stop when a disabled router's link that %s was reached by arrow, left, and enabled (D239)", (_how, Link) => {
    const page = (disabled: boolean) => (
      <>
        <Tabs value="all" onValueChange={() => {}}>
          <TabList aria-label="Cards">
            <Tab value="all">All</Tab>
            <Tab value="blocked" disabled={disabled}><Link to="/b">Blocked</Link></Tab>
          </TabList>
        </Tabs>
        <button>Other</button>
      </>
    );
    const { rerender } = render(page(true));
    screen.getByRole("tab", { name: "All" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(stops()).toEqual(["Blocked"]);
    screen.getByRole("button", { name: "Other" }).focus();
    rerender(page(false));
    expect(stops()).toEqual(["All"]);
    expect(screen.getByRole("button", { name: "Other" })).toHaveFocus();
  });

  it("the list keeps a tab stop when the disabled tab that held it gets an address (D239)", () => {
    const page = (href?: string) => (
      <>
        <Tabs value="all" onValueChange={() => {}}>
          <TabList aria-label="Cards">
            <Tab value="all">All</Tab>
            <Tab value="blocked" disabled href={href}>Blocked</Tab>
          </TabList>
        </Tabs>
        <button>Other</button>
      </>
    );
    const { rerender } = render(page());
    screen.getByRole("tab", { name: "All" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    screen.getByRole("button", { name: "Other" }).focus();
    rerender(page("/b"));
    expect(stops()).toEqual(["All"]);
  });
  it("the list keeps a tab stop when the disabled tab that held it goes away (D239)", () => {
    const page = (blocked: boolean) => (
      <>
        <Tabs value="all" onValueChange={() => {}}>
          <TabList aria-label="Cards">
            <Tab value="all">All</Tab>
            {blocked && <Tab value="blocked" disabled>Blocked</Tab>}
          </TabList>
        </Tabs>
        <button>Other</button>
      </>
    );
    const { rerender } = render(page(true));
    screen.getByRole("tab", { name: "All" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    screen.getByRole("button", { name: "Other" }).focus();
    rerender(page(false));
    expect(stops()).toEqual(["All"]);
  });

  it("keeps the focus in another window's document too (D227)", () => {
    const frame = document.body.appendChild(document.createElement("iframe"));
    const doc = frame.contentDocument!;
    const list = (disabled: boolean) => createPortal(
      <Tabs value="all" onValueChange={() => {}}>
        <TabList aria-label="Cards"><Tab value="blocked" disabled={disabled}><Link to="/b">Blocked</Link></Tab></TabList>
      </Tabs>,
      doc.body,
    );
    const { rerender, unmount } = render(list(false));
    doc.querySelector<HTMLElement>("[role=tab]")!.focus();
    rerender(list(true));
    expect(doc.activeElement).toBe(doc.querySelector("[role=tab]"));
    unmount();
    frame.remove();
  });

  it("fills its ref and the link's own, and keeps both classes", () => {
    const ref = createRef<HTMLAnchorElement>();
    const own = createRef<HTMLAnchorElement>();
    const { tab } = setup(
      <Tab value="blocked" ref={ref} className="mine"><Link to="/b" ref={own} className="theirs">Blocked</Link></Tab>,
    );
    expect(ref.current).toBe(tab);
    expect(own.current).toBe(tab);
    expect(tab).toHaveClass("mine", "theirs");
  });

  it("an element that is no link stays a label in a button", () => {
    const { tab } = setup(<Tab value="blocked"><span>Blocked</span></Tab>);
    expect(tab.tagName).toBe("BUTTON");
  });

  it("warns when a link ends up inside the button", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Wrapped = () => <a href="/b">Blocked</a>;
    setup(<Tab value="blocked"><Wrapped /></Tab>);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi Tab"));
  });
});

describe("Tab count (D204)", () => {
  const count = <Count value={4} label="4 to check" />;
  it.each([
    ["a button", <Tab key="b" value="blocked" count={count}>Blocked</Tab>],
    ["href", <Tab key="b" value="blocked" count={count} href="/b">Blocked</Tab>],
    ["a router's link", <Tab key="b" value="blocked" count={count}><Link to="/b">Blocked</Link></Tab>],
    ["a disabled router's link", <Tab key="b" value="blocked" disabled count={count}><Link to="/b">Blocked</Link></Tab>],
  ])("on %s joins the name", (_how, second) => {
    expect(setup(second).tab).toHaveAccessibleName("Blocked 4 to check");
  });

  it("without one the markup is unchanged", () => {
    expect(setup(<Tab value="blocked">Blocked</Tab>).tab.innerHTML).toBe("Blocked");
  });
});
