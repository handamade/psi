import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Count } from "../Count/Count.js";
import { Tabs } from "../Tabs/Tabs.js";
import { TabPanel } from "../Tabs/TabPanel.js";
import { Segment } from "./Segment.js";
import { SegmentedControl } from "./SegmentedControl.js";

const segments = [
  <Segment key="all" value="all" count={<Count value={1204} />}>All</Segment>,
  <Segment key="blocked" value="blocked" count={<Count value={4} tone="attention" label="4 stuck" />}>Blocked</Segment>,
  <Segment key="old" value="old" count={null}>Old</Segment>,
  <Segment key="new" value="new" count={0}>New</Segment>,
];

describe("Segment count (D213)", () => {
  it("joins the name in a radio group, and no count leaves nothing", () => {
    render(<SegmentedControl aria-label="Cards" value="all" onValueChange={() => {}}>{segments}</SegmentedControl>);
    expect(screen.getAllByRole("radio").map((el) => el.textContent)).toEqual(["All 999+", "Blocked 44 stuck", "Old", "New 0"]);
    expect(screen.getByRole("radio", { name: "All 999+" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Blocked 4 stuck" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Old" }).children).toHaveLength(1);
  });

  it("joins the name of a tab", () => {
    render(
      <Tabs value="map" onValueChange={() => {}}>
        <SegmentedControl aria-label="View">
          <Segment value="map" count={<Count value={3} />}>Map</Segment>
          <Segment value="list">List</Segment>
        </SegmentedControl>
        <TabPanel value="map">m</TabPanel>
        <TabPanel value="list">l</TabPanel>
      </Tabs>,
    );
    expect(screen.getByRole("tab", { name: "Map 3" })).toBeInTheDocument();
  });

  describe('with overflow="select"', () => {
    beforeEach(() => {
      vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} unobserve() {} });
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const width = this.hasAttribute("data-psi-segmented-overflow") ? 120 : this.hasAttribute("data-psi-segment") ? 100 : 0;
        return { width, height: 32, top: 0, left: 0, right: width, bottom: 32, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
      });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("the options carry the count's words", () => {
      render(
        <SegmentedControl aria-label="Cards" overflow="select" value="all" onValueChange={() => {}}>
          {segments}
          <Segment value="odd" count={<b>7</b>}>Odd</Segment>
        </SegmentedControl>,
      );
      expect(screen.getAllByRole("option").map((el) => el.textContent)).toEqual([
        "All 999+", "Blocked 4 stuck", "Old", "New 0", "Odd",
      ]);
    });
  });
});
