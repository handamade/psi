import { describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { createRef } from "react";
import type { ReactNode, Ref } from "react";
import { Tabs } from "./Tabs.js";
import type { TabsHandle } from "./Tabs.js";
import { Tab } from "./Tab.js";
import { TabList } from "./TabList.js";
import { TabPanel } from "./TabPanel.js";
import { TabsBar } from "./TabsBar.js";
import { Segment } from "../SegmentedControl/Segment.js";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.js";

const noop = () => {};

function Set({
  handleRef,
  onValueChange = noop,
  inner,
  value = "a",
  orientation,
}: {
  handleRef?: Ref<TabsHandle>;
  onValueChange?: (v: string) => void;
  inner?: ReactNode;
  value?: string;
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <Tabs value={value} onValueChange={onValueChange} handleRef={handleRef} orientation={orientation}>
      <TabList aria-label="Outer">
        <Tab value="a">Outer A</Tab>
        <Tab value="b">Outer B</Tab>
        <Tab value="c" disabled>Outer C</Tab>
      </TabList>
      <TabPanel value="a">{inner}</TabPanel>
      <TabPanel value="b">B</TabPanel>
      <TabPanel value="c">C</TabPanel>
    </Tabs>
  );
}

describe("Tabs handleRef: focusTab (D182)", () => {
  it("focuses the tab of that value and leaves the selection to the app", () => {
    const handle = createRef<TabsHandle>();
    const onValueChange = vi.fn();
    render(<Set handleRef={handle} onValueChange={onValueChange} />);
    let found: boolean | undefined;
    act(() => { found = handle.current?.focusTab("b"); });
    expect(found).toBe(true);
    expect(screen.getByRole("tab", { name: "Outer B" })).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: "Outer A" })).toHaveAttribute("aria-selected", "true");
  });

  it("moves the list's one tab stop to it", () => {
    const handle = createRef<TabsHandle>();
    render(<Set handleRef={handle} />);
    act(() => void handle.current?.focusTab("b"));
    expect(screen.getAllByRole("tab").map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
  });

  it("keeps one stop when the app selects the tab in the same handler", () => {
    const handle = createRef<TabsHandle>();
    const { rerender } = render(<Set handleRef={handle} />);
    act(() => void handle.current?.focusTab("b"));
    rerender(<Set handleRef={handle} value="b" />);
    expect(screen.getAllByRole("tab").map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
  });

  it("reaches a disabled tab, as the arrow keys do", () => {
    const handle = createRef<TabsHandle>();
    render(<Set handleRef={handle} />);
    act(() => void handle.current?.focusTab("c"));
    expect(screen.getByRole("tab", { name: "Outer C" })).toHaveFocus();
  });

  it("returns false and moves nothing for a value with no tab", () => {
    const handle = createRef<TabsHandle>();
    render(<Set handleRef={handle} />);
    expect(handle.current?.focusTab("zzz")).toBe(false);
    expect(document.body).toHaveFocus();
  });

  it("never reaches into a nested tab set with the same values", () => {
    const outer = createRef<TabsHandle>();
    const inner = createRef<TabsHandle>();
    render(
      <Set
        handleRef={outer}
        inner={
          <Tabs value="x" onValueChange={noop} handleRef={inner}>
            <TabList aria-label="Inner"><Tab value="x">Inner X</Tab><Tab value="b">Inner B</Tab></TabList>
            <TabPanel value="x">X</TabPanel>
            <TabPanel value="b">B</TabPanel>
          </Tabs>
        }
      />,
    );
    act(() => void outer.current?.focusTab("b"));
    expect(screen.getByRole("tab", { name: "Outer B" })).toHaveFocus();
    expect(outer.current?.focusTab("x")).toBe(false);
    act(() => void inner.current?.focusTab("b"));
    expect(screen.getByRole("tab", { name: "Inner B" })).toHaveFocus();
  });

  it("works when a SegmentedControl is the tab list", () => {
    const handle = createRef<TabsHandle>();
    render(
      <Tabs value="a" onValueChange={noop} handleRef={handle}>
        <SegmentedControl aria-label="View"><Segment value="a">A</Segment><Segment value="b">B</Segment></SegmentedControl>
        <TabPanel value="a">A</TabPanel>
        <TabPanel value="b">B</TabPanel>
      </Tabs>,
    );
    act(() => void handle.current?.focusTab("b"));
    expect(screen.getByRole("tab", { name: "B" })).toHaveFocus();
  });

  it("leaves `ref` on the wrapper", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <Tabs value="a" onValueChange={noop} ref={ref}><TabList aria-label="T"><Tab value="a">A</Tab></TabList></Tabs>,
    );
    expect(ref.current).toBe(container.firstChild);
  });
});

describe("each part carries its own set's orientation (D182)", () => {
  it.each([["horizontal", "vertical"], ["vertical", "horizontal"]] as const)("%s holding %s", (outer, inner) => {
    render(
      <Set
        orientation={outer}
        inner={
          <Tabs value="x" onValueChange={noop} orientation={inner}>
            <TabList aria-label="Inner"><Tab value="x">Inner X</Tab></TabList>
            <TabPanel value="x">X</TabPanel>
          </Tabs>
        }
      />,
    );
    expect(screen.getByRole("tablist", { name: "Outer" })).toHaveAttribute("data-orientation", outer);
    expect(screen.getByRole("tab", { name: "Outer A" })).toHaveAttribute("data-orientation", outer);
    expect(screen.getByRole("tablist", { name: "Inner" })).toHaveAttribute("data-orientation", inner);
    expect(screen.getByRole("tab", { name: "Inner X" })).toHaveAttribute("data-orientation", inner);
  });

  it("the bar too", () => {
    const { container } = render(
      <Tabs value="a" onValueChange={noop}>
        <TabsBar className="bar"><TabList aria-label="T"><Tab value="a">A</Tab></TabList></TabsBar>
      </Tabs>,
    );
    expect(container.querySelector(".bar")).toHaveAttribute("data-orientation", "horizontal");
  });
});
