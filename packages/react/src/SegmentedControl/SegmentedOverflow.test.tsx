// D170: overflow="menu". jsdom lays nothing out, so each test stubs the
// geometry: a segment is 100px (its label 80), the More button 70 (its label
// 40, so the chevron adds 10), and the outer box is `boxWidth`. A fake
// ResizeObserver lets a test resize the box. Anything inside the open Menu
// needs `{ hidden: true }`: jsdom's stylesheet hides every [popover].
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SegmentedControl } from "./SegmentedControl.js";
import { Segment } from "./Segment.js";
import { Tabs } from "../Tabs/Tabs.js";
import { TabPanel } from "../Tabs/TabPanel.js";

let boxWidth = 1000;
const observers: Array<() => void> = [];

function rect(width: number) {
  return {
    width,
    height: 32,
    top: 0,
    left: 0,
    right: width,
    bottom: 32,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect;
}

beforeEach(() => {
  boxWidth = 1000;
  observers.length = 0;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private cb: () => void) {}
      observe() {
        observers.push(() => this.cb());
      }
      disconnect() {}
      unobserve() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this.hasAttribute("data-psi-segmented-overflow"))
        return rect(boxWidth);
      if (this.hasAttribute("data-psi-segment")) return rect(100);
      if (this.hasAttribute("data-psi-segmented-more")) return rect(70);
      if (this.hasAttribute("data-psi-more-label")) return rect(40);
      if (this.parentElement?.hasAttribute("data-psi-segment")) return rect(80);
      return rect(0);
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function resize(width: number) {
  boxWidth = width;
  act(() => observers.forEach((o) => o()));
}

function Range({
  initial = "7d",
  onChange,
}: {
  initial?: string;
  onChange?: (v: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <SegmentedControl
      aria-label="Range"
      overflow="menu"
      value={value}
      onValueChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    >
      <Segment value="7d">Last 7 days</Segment>
      <Segment value="30d">Last 30 days</Segment>
      <Segment value="q">This quarter</Segment>
      <Segment value="all">All time</Segment>
    </SegmentedControl>
  );
}

const shown = () => screen.queryAllByRole("radio").map((r) => r.textContent);
const more = () => screen.queryByRole("button", { name: /More|,/ });

describe("SegmentedControl overflow='menu' (D170)", () => {
  it("shows every segment and no More button when they fit", () => {
    render(<Range />);
    expect(shown()).toEqual([
      "Last 7 days",
      "Last 30 days",
      "This quarter",
      "All time",
    ]);
    expect(more()).toBeNull();
  });

  it("moves trailing segments into the More menu as the box narrows, and back as it widens", () => {
    render(<Range />);
    resize(399);
    expect(shown()).toEqual(["Last 7 days", "Last 30 days", "This quarter"]);
    expect(more()).toHaveTextContent("More");
    resize(300);
    expect(shown()).toEqual(["Last 7 days", "Last 30 days"]);
    resize(1000);
    expect(shown()).toHaveLength(4);
    expect(more()).toBeNull();
  });

  it("keeps the moved segments in the DOM, hidden, so the group still owns every radio", () => {
    render(<Range />);
    resize(300);
    const all = screen.getAllByRole("radio", { hidden: true });
    expect(all).toHaveLength(4);
    expect(all.slice(2).every((r) => r.hidden)).toBe(true);
  });

  it("collapses to the More button alone, showing the selection, below two shown segments", () => {
    render(<Range initial="30d" />);
    resize(260);
    expect(shown()).toEqual([]);
    const button = screen.getByRole("button", { name: "Last 30 days, More" });
    expect(button).toHaveTextContent("Last 30 days");
    expect(button).toHaveAttribute("data-selected");
  });

  it("names the plain More button after the group", () => {
    render(<Range />);
    resize(300);
    expect(screen.getByRole("button", { name: "More, Range" })).toHaveAttribute(
      "aria-haspopup",
      "menu",
    );
  });

  it("lists only the moved segments in the menu, as menuitemradio, and selecting one selects it", async () => {
    const onChange = vi.fn();
    render(<Range onChange={onChange} />);
    resize(300);
    await userEvent.click(more()!);
    const items = screen.getAllByRole("menuitemradio", { hidden: true });
    expect(items.map((i) => i.textContent)).toEqual([
      "This quarter",
      "All time",
    ]);
    expect(items.every((i) => i.getAttribute("aria-checked") === "false")).toBe(
      true,
    );
    await userEvent.click(items[1]!);
    expect(onChange).toHaveBeenCalledWith("all");
    // The selection is now in the menu: the button carries its label.
    expect(
      screen.getByRole("button", { name: "All time, More" }),
    ).toHaveAttribute("data-selected");
  });

  it("puts the Tab stop on the first shown segment while the selection is in the menu", async () => {
    render(<Range initial="all" />);
    resize(320); // two shown + a 110px button carrying "All time"
    await userEvent.tab();
    expect(document.activeElement).toHaveTextContent("Last 7 days");
    await userEvent.tab();
    expect(document.activeElement).toHaveAttribute("data-psi-segmented-more");
  });

  it("roves the arrow keys over the shown segments only, wrapping among them", async () => {
    const onChange = vi.fn();
    render(<Range onChange={onChange} />);
    resize(300);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("30d");
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("7d");
    await userEvent.keyboard("{End}");
    expect(onChange).toHaveBeenLastCalledWith("30d");
  });

  it("keeps a moved tab's id, so its TabPanel stays labelled inside Tabs", () => {
    function Views() {
      const [value, setValue] = useState("map");
      return (
        <Tabs value={value} onValueChange={setValue}>
          <SegmentedControl aria-label="Diagram" overflow="menu">
            <Segment value="map">Map</Segment>
            <Segment value="trace">Trace</Segment>
            <Segment value="log">Log</Segment>
          </SegmentedControl>
          <TabPanel value="map">map</TabPanel>
          <TabPanel value="trace">trace</TabPanel>
          <TabPanel value="log">log</TabPanel>
        </Tabs>
      );
    }
    render(<Views />);
    resize(280);
    const log = screen.getAllByRole("tab", { hidden: true })[2]!;
    expect(log.hidden).toBe(true);
    expect(
      document.getElementById(log.getAttribute("aria-controls")!),
    ).not.toBeNull();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "Map",
      "Trace",
    ]);
  });

  it("leaves overflow='truncate' (the default) as it was: no outer box, no More button", () => {
    const { container } = render(
      <SegmentedControl aria-label="Theme" value="a" onValueChange={() => {}}>
        <Segment value="a">A</Segment>
        <Segment value="b">B</Segment>
      </SegmentedControl>,
    );
    expect(container.firstElementChild).toHaveAttribute("role", "radiogroup");
    expect(container.querySelector("[data-psi-segmented-overflow]")).toBeNull();
  });
});
