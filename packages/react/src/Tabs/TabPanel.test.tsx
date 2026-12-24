import { useEffect } from "react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Tab } from "./Tab.js";
import { TabList } from "./TabList.js";
import { TabPanel } from "./TabPanel.js";
import { Tabs } from "./Tabs.js";

const Set = ({ value = "a", a, b = "B", lazy }: { value?: string; a: ReactNode; b?: ReactNode; lazy?: boolean }) => (
  <Tabs value={value} onValueChange={() => {}}>
    <TabList aria-label="T"><Tab value="a">A</Tab><Tab value="b">B</Tab></TabList>
    <TabPanel value="a" lazy={lazy}>{a}</TabPanel>
    <TabPanel value="b" lazy={lazy}>{b}</TabPanel>
  </Tabs>
);
const panel = () => screen.getByRole("tabpanel");

describe("TabPanel's Tab stop (D204)", () => {
  it("is one while nothing in it is", () => {
    render(<Set a="Text" />);
    expect(panel()).toHaveAttribute("tabindex", "0");
  });

  it.each([
    ["a field", <input key="x" aria-label="F" />],
    ["a link", <a key="x" href="/x">L</a>],
    ["a tabindex", <div key="x" tabIndex={0}>S</div>],
  ])("is none with %s", (_what, a) => {
    render(<Set a={a} />);
    expect(panel()).toHaveAttribute("tabindex", "-1");
  });

  it.each([
    ["a disabled button", <button key="x" disabled>B</button>],
    ["a button out of the tab order", <button key="x" tabIndex={-1}>B</button>],
    ["a hidden one", <div key="x" hidden><button>B</button></div>],
    ["an anchor without an address", <a key="x">L</a>],
  ])("stays one with only %s", (_what, a) => {
    render(<Set a={a} />);
    expect(panel()).toHaveAttribute("tabindex", "0");
  });

  it("follows content that changes by itself", async () => {
    render(<Set a={<div data-testid="box" />} />);
    expect(panel()).toHaveAttribute("tabindex", "0");
    const button = document.createElement("button");
    await act(async () => { screen.getByTestId("box").append(button); });
    expect(panel()).toHaveAttribute("tabindex", "-1");
    await act(async () => { button.disabled = true; });
    expect(panel()).toHaveAttribute("tabindex", "0");
  });

  it("is looked at again when another panel is selected", () => {
    const { rerender } = render(<Set a={<input aria-label="F" />} />);
    rerender(<Set value="b" a={<input aria-label="F" />} />);
    expect(panel()).toHaveTextContent("B");
    expect(panel()).toHaveAttribute("tabindex", "0");
  });
});

describe("TabPanel's Tab stop, first looked at while something around it is hidden (D204)", () => {
  it("is right in a set inside another set's panel", () => {
    const set = (value: string) => <Set value={value} a="A" b={<Set a={<input aria-label="F" />} />} />;
    const { rerender } = render(set("a"));
    rerender(set("b"));
    expect(screen.getByRole("textbox").closest("[role=tabpanel]")).toHaveAttribute("tabindex", "-1");
  });

  it("is right in a Dialog that was closed, where the browser calls everything invisible", () => {
    const proto = Element.prototype as { checkVisibility?: () => boolean };
    proto.checkVisibility = () => false;
    try {
      render(<Set a={<input aria-label="F" />} />);
      expect(panel()).toHaveAttribute("tabindex", "-1");
    } finally {
      delete proto.checkVisibility;
    }
  });
});

describe("TabPanel lazy (D204)", () => {
  function Probe({ name, on }: { name: string; on: (what: string) => void }) {
    useEffect(() => {
      on(`${name} in`);
      return () => on(`${name} out`);
    }, [name, on]);
    return <input aria-label={name} />;
  }

  it("mounts the content with the first selection, and keeps it", () => {
    const on = vi.fn();
    const set = (value: string) => <Set lazy value={value} a={<Probe name="a" on={on} />} b={<Probe name="b" on={on} />} />;
    const { rerender } = render(set("a"));
    expect(on.mock.calls).toEqual([["a in"]]);
    const tab = screen.getByRole("tab", { name: "B" });
    expect(document.getElementById(tab.getAttribute("aria-controls")!)).toBeEmptyDOMElement();
    rerender(set("b"));
    rerender(set("a"));
    expect(on.mock.calls).toEqual([["a in"], ["b in"]]);
  });

  it("is off by default", () => {
    const on = vi.fn();
    render(<Set a="A" b={<Probe name="b" on={on} />} />);
    expect(on).toHaveBeenCalledWith("b in");
  });
});
