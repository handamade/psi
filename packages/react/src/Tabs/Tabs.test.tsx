import { useState } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tabs, TabsContext } from "./Tabs.js";
import { TabList } from "./TabList.js";
import { Tab } from "./Tab.js";
import { TabPanel } from "./TabPanel.js";
import { TabsBar } from "./TabsBar.js";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.js";
import { Segment } from "../SegmentedControl/Segment.js";

function Fixture({
  value = "all",
  onValueChange = () => {},
  orientation,
}: {
  value?: string;
  onValueChange?: (v: string) => void;
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <Tabs value={value} onValueChange={onValueChange} orientation={orientation}>
      <TabList aria-label="Views">
        <Tab value="all">All</Tab>
        <Tab value="uncategorised">Uncategorised</Tab>
        <Tab value="archived" disabled>
          Archived
        </Tab>
        <Tab value="month">This month</Tab>
      </TabList>
      <TabPanel value="all">All rows</TabPanel>
      <TabPanel value="uncategorised">Uncategorised rows</TabPanel>
      <TabPanel value="archived">Archived rows</TabPanel>
      <TabPanel value="month">Month rows</TabPanel>
    </Tabs>
  );
}

describe("Tabs", () => {
  it("names the tablist and defaults to horizontal", () => {
    render(<Fixture />);
    const list = screen.getByRole("tablist", { name: "Views" });
    expect(list).toHaveAttribute("aria-orientation", "horizontal");
  });

  it("reflects vertical orientation", () => {
    render(<Fixture orientation="vertical" />);
    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
  });

  it("marks only the matching tab selected", () => {
    render(<Fixture value="uncategorised" />);
    expect(screen.getByRole("tab", { name: "Uncategorised" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "false");
  });

  it("wires aria-controls and aria-labelledby both ways", () => {
    render(<Fixture value="all" />);
    const tab = screen.getByRole("tab", { name: "All" });
    const panel = screen.getByRole("tabpanel");
    expect(tab.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.getAttribute("aria-labelledby")).toBe(tab.id);
  });

  it("keeps exactly one tab in the tab order (roving tabindex)", () => {
    render(<Fixture value="uncategorised" />);
    const tabs = screen.getAllByRole("tab");
    const focusable = tabs.filter((t) => t.tabIndex === 0);
    expect(focusable).toHaveLength(1);
    expect(focusable[0]).toHaveAccessibleName("Uncategorised");
  });

  it("renders every panel but hides the unselected ones", () => {
    const { container } = render(<Fixture value="all" />);
    // All four exist in the DOM — aria-controls must resolve, and panel state
    // (a half-filled form) must survive a tab switch.
    const panels = container.querySelectorAll('[role="tabpanel"]');
    expect(panels).toHaveLength(4);
    // Only the selected one is exposed.
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("All rows");
  });

  it("makes the active panel a tab stop", () => {
    // Without tabIndex=0 a panel whose content has no focusable element is
    // unreachable by keyboard.
    render(<Fixture />);
    expect(screen.getByRole("tabpanel")).toHaveAttribute("tabindex", "0");
  });

  it("reports selection on click without selecting itself", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Fixture value="all" onValueChange={onValueChange} />);

    await user.click(screen.getByRole("tab", { name: "This month" }));
    expect(onValueChange).toHaveBeenCalledWith("month");
    // Controlled-only (D50/D53/D62): the consumer flips `value`.
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
  });

  it("marks a disabled tab aria-disabled and refuses to select it", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Fixture onValueChange={onValueChange} />);

    const archived = screen.getByRole("tab", { name: "Archived" });
    // aria-disabled, not the disabled attribute — it stays discoverable (D53).
    expect(archived).toHaveAttribute("aria-disabled", "true");
    expect(archived).not.toHaveAttribute("disabled");

    await user.click(archived);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("scopes tabs to their own list when two sets coexist", () => {
    render(
      <>
        <Fixture value="all" />
        <Tabs value="x" onValueChange={() => {}}>
          <TabList aria-label="Other">
            <Tab value="x">X</Tab>
          </TabList>
          <TabPanel value="x">X panel</TabPanel>
        </Tabs>
      </>,
    );
    const other = screen.getByRole("tablist", { name: "Other" });
    expect(within(other).getAllByRole("tab")).toHaveLength(1);
    // Ids must not collide across independent sets.
    const allIds = screen.getAllByRole("tab").map((t) => t.id);
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});

describe("Tabs when value matches no tab (D93)", () => {
  function Orphan({ value = "gone", firstDisabled = false }: { value?: string; firstDisabled?: boolean }) {
    return (
      <Tabs value={value} onValueChange={() => {}}>
        <TabList aria-label="Views">
          <Tab value="a" disabled={firstDisabled}>
            A
          </Tab>
          <Tab value="b">B</Tab>
        </TabList>
        <TabPanel value="a">x</TabPanel>
        <TabPanel value="b">y</TabPanel>
      </Tabs>
    );
  }

  function withWarnSpy<T>(run: (warn: ReturnType<typeof vi.spyOn>) => T): T {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      return run(warn);
    } finally {
      warn.mockRestore();
    }
  }

  it("keeps exactly one tab stop and selects nothing", () => {
    withWarnSpy(() => {
      render(<Orphan />);
      const tabs = screen.getAllByRole("tab");
      const stops = tabs.filter((t) => t.getAttribute("tabindex") === "0");
      expect(stops).toHaveLength(1);
      expect(stops[0]).toHaveTextContent("A");
      // The selection stays the consumer's: none is selected.
      tabs.forEach((t) => expect(t).toHaveAttribute("aria-selected", "false"));
    });
  });

  it("skips a disabled first tab when choosing the fallback stop", () => {
    withWarnSpy(() => {
      render(<Orphan firstDisabled />);
      const stops = screen.getAllByRole("tab").filter((t) => t.getAttribute("tabindex") === "0");
      expect(stops).toHaveLength(1);
      expect(stops[0]).toHaveTextContent("B");
    });
  });

  it("warns once, naming the value that matched nothing", () => {
    withWarnSpy((warn) => {
      const { rerender } = render(<Orphan />);
      expect(warn).toHaveBeenCalledOnce();
      expect(warn).toHaveBeenCalledWith(
        'Tabs: value "gone" matches no tab; the first enabled tab takes the tab stop.',
      );
      // A re-render with the same value is not a second report.
      rerender(<Orphan />);
      expect(warn).toHaveBeenCalledOnce();
    });
  });

  it("neither warns nor moves the stop when value matches an enabled tab", () => {
    withWarnSpy((warn) => {
      render(<Orphan value="b" />);
      const stops = screen.getAllByRole("tab").filter((t) => t.getAttribute("tabindex") === "0");
      expect(stops).toHaveLength(1);
      expect(stops[0]).toHaveTextContent("B");
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it("hands the stop back to the selected tab once value matches", () => {
    withWarnSpy(() => {
      const { rerender } = render(<Orphan />);
      rerender(<Orphan value="b" />);
      const stops = screen.getAllByRole("tab").filter((t) => t.getAttribute("tabindex") === "0");
      expect(stops).toHaveLength(1);
      expect(stops[0]).toHaveTextContent("B");
    });
  });

  it("follows document order when a tab is inserted before the first", () => {
    withWarnSpy(() => {
      const view = (withZero: boolean) => (
        <Tabs value="gone" onValueChange={() => {}}>
          <TabList aria-label="Views">
            {withZero ? <Tab value="z">Z</Tab> : null}
            <Tab value="a">A</Tab>
          </TabList>
        </Tabs>
      );
      const { rerender } = render(view(false));
      rerender(view(true));
      const stops = screen.getAllByRole("tab").filter((t) => t.getAttribute("tabindex") === "0");
      expect(stops).toHaveLength(1);
      expect(stops[0]).toHaveTextContent("Z");
    });
  });

  const stopsOf = () =>
    screen.getAllByRole("tab").filter((t) => t.getAttribute("tabindex") === "0");

  it("leaves a selected disabled tab the stop when an enabled tab exists", () => {
    withWarnSpy((warn) => {
      // Disabled tabs stay focusable (aria-disabled), and the stop belongs to
      // the active tab, as it did before D93.
      render(<Orphan value="a" firstDisabled />);
      expect(stopsOf()).toHaveLength(1);
      expect(stopsOf()[0]).toHaveTextContent("A");
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it("gives the first tab the stop when value matches nothing and every tab is disabled", () => {
    withWarnSpy((warn) => {
      render(
        <Tabs value="gone" onValueChange={() => {}}>
          <TabList aria-label="Views">
            <Tab value="a" disabled>
              A
            </Tab>
            <Tab value="b" disabled>
              B
            </Tab>
          </TabList>
        </Tabs>,
      );
      expect(stopsOf()).toHaveLength(1);
      expect(stopsOf()[0]).toHaveTextContent("A");
      expect(warn).toHaveBeenCalledOnce();
    });
  });

  it("moves the stop to the next enabled tab when the fallback tab unmounts", () => {
    withWarnSpy(() => {
      const view = (showA: boolean) => (
        <Tabs value="gone" onValueChange={() => {}}>
          <TabList aria-label="Views">
            {showA ? <Tab value="a">A</Tab> : null}
            <Tab value="b">B</Tab>
            <Tab value="c">C</Tab>
          </TabList>
        </Tabs>
      );
      const { rerender } = render(view(true));
      expect(stopsOf()[0]).toHaveTextContent("A");
      rerender(view(false));
      expect(stopsOf()).toHaveLength(1);
      expect(stopsOf()[0]).toHaveTextContent("B");
    });
  });

  it("moves the stop when the fallback tab becomes disabled, and back when it is enabled", () => {
    withWarnSpy(() => {
      const { rerender } = render(<Orphan />);
      expect(stopsOf()[0]).toHaveTextContent("A");
      rerender(<Orphan firstDisabled />);
      expect(stopsOf()).toHaveLength(1);
      expect(stopsOf()[0]).toHaveTextContent("B");
      rerender(<Orphan />);
      expect(stopsOf()).toHaveLength(1);
      expect(stopsOf()[0]).toHaveTextContent("A");
    });
  });

  it("keeps one tab stop after the keyboard reaches a disabled tab and a click moves on (D132)", async () => {
    const user = userEvent.setup();
    function Live() {
      const [v, setV] = useState("all");
      return <Fixture value={v} onValueChange={setV} />;
    }
    render(<Live />);
    screen.getByRole("tab", { name: "Uncategorised" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Archived" }));
    await user.click(screen.getByRole("tab", { name: "This month" }));
    const stops = screen.getAllByRole("tab").filter((t) => t.tabIndex === 0);
    expect(stops).toEqual([screen.getByRole("tab", { name: "This month" })]);
  });

  it("hides its Tabs from a panel's content: a Tab in a panel throws (D132)", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      render(
        <Tabs value="a" onValueChange={() => {}}>
          <TabList aria-label="Views">
            <Tab value="a">A</Tab>
          </TabList>
          <TabPanel value="a">
            <Tab value="stray">Stray</Tab>
          </TabPanel>
        </Tabs>,
      ),
    ).toThrow(/must be rendered inside <Tabs>/);
    vi.restoreAllMocks();
  });

  it("still works under a hand-written TabsContext.Provider, falling back to value", () => {
    render(
      <TabsContext.Provider
        value={{ value: "b", onValueChange: () => {}, orientation: "horizontal", idPrefix: "x" }}
      >
        <Tab value="a">A</Tab>
        <Tab value="b">B</Tab>
      </TabsContext.Provider>,
    );
    expect(stopsOf()).toHaveLength(1);
    expect(stopsOf()[0]).toHaveTextContent("B");
  });
});

describe("TabsBar (D165)", () => {
  function Bar({ list }: { list: "tabs" | "segments" }) {
    const [value, setValue] = useState("chart");
    return (
      <Tabs value={value} onValueChange={setValue}>
        <TabsBar>
          <h3>Spending</h3>
          {list === "tabs" ? (
            <TabList aria-label="Spending: view">
              <Tab value="chart">Chart</Tab>
              <Tab value="table">Table</Tab>
            </TabList>
          ) : (
            <SegmentedControl aria-label="Spending: view">
              <Segment value="chart">Chart</Segment>
              <Segment value="table">Table</Segment>
            </SegmentedControl>
          )}
        </TabsBar>
        <TabPanel value="chart">The chart</TabPanel>
        <TabPanel value="table">The table</TabPanel>
      </Tabs>
    );
  }

  it.each(["tabs", "segments"] as const)("a %s list in a bar still selects its panels", async (list) => {
    render(<Bar list={list} />);
    expect(screen.getByRole("tabpanel", { name: "Chart" })).toBeVisible();
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(screen.getByRole("tabpanel", { name: "Table" })).toBeVisible();
    expect(screen.getByText("The chart")).not.toBeVisible();
  });

  it.each(["tabs", "segments"] as const)("a %s list in a bar keeps one tab stop (D93)", (list) => {
    render(<Bar list={list} />);
    expect(screen.getByRole("tab", { name: "Chart" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Table" })).toHaveAttribute("tabindex", "-1");
  });

  it("is a plain div with no role, holding its children", () => {
    const { container } = render(<Bar list="tabs" />);
    const bar = screen.getByText("Spending").parentElement!;
    expect(bar.tagName).toBe("DIV");
    expect(bar).not.toHaveAttribute("role");
    expect(bar).toContainElement(screen.getByRole("tablist"));
    expect(container.querySelectorAll("[role='tablist']")).toHaveLength(1);
  });

  it("warns in a vertical Tabs", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Tabs value="a" onValueChange={() => {}} orientation="vertical">
        <TabsBar>
          <TabList aria-label="Views"><Tab value="a">A</Tab></TabList>
        </TabsBar>
        <TabPanel value="a">A</TabPanel>
      </Tabs>,
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi TabsBar"));
    warn.mockRestore();
  });

  it("throws outside Tabs", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TabsBar>x</TabsBar>)).toThrow(/Psi TabsBar: must be rendered inside <Tabs>/);
    vi.restoreAllMocks();
  });
});

describe("compact density tokens (D174)", () => {
  it("the tab binds the default-row height and padding tokens", () => {
    const css = readFileSync(join(import.meta.dirname, "tabs.module.css"), "utf8");
    expect(css).toMatch(/height:\s*var\(--psi-tabs-default-height\);/);
    expect(css).toMatch(/padding-inline:\s*var\(--psi-tabs-default-padding-x\);/);
    expect(css).not.toMatch(/--psi-tabs-40-(height|padding-x)\)/);
  });
});
