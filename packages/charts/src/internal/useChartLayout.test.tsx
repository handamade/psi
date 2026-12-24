import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LAYOUT, LayoutProbe, useChartLayout, type ChartLayout } from "./useChartLayout";

let seen: ChartLayout[] = [];
function Probe() {
  const [ref, layout] = useChartLayout();
  seen.push(layout);
  return <LayoutProbe probeRef={ref} />;
}
const box = (el: Element) => el.querySelector<HTMLElement>("[data-psi-chart-layout] > span")!;
const compact = { width: "40px", height: "16px", paddingTop: "6px", paddingRight: "12px", paddingBottom: "6px", paddingLeft: "12px" };

afterEach(() => {
  seen = [];
  vi.unstubAllGlobals();
});

describe("useChartLayout (D196)", () => {
  it("is the default layout where nothing can be measured, and never draws twice for it", () => {
    render(<Probe />);
    expect(new Set(seen)).toEqual(new Set([DEFAULT_LAYOUT]));
  });

  it("reads the probe's box, and again when the box changes size", () => {
    let fire = () => {};
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { fire = cb; } observe() {} disconnect() {} });
    const { container } = render(<Probe />);
    Object.assign(box(container).style, compact);
    box(container).style.setProperty("--psi-chart-axis-width", "40px");
    act(() => fire());
    expect(seen.at(-1)).toEqual({ axisWidth: 40, axisHeight: 16, tickGap: 6, tickOffset: 12, plotPadding: 6, plotEnd: 12 });
    const last = seen.at(-1);
    act(() => fire());
    expect(seen.at(-1)).toBe(last); // the same object: nothing is drawn again
  });

  it("takes a token set to 0 as 0, not as a missing one", () => {
    let fire = () => {};
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { fire = cb; } observe() {} disconnect() {} });
    const { container } = render(<Probe />);
    Object.assign(box(container).style, compact, { width: "0px" });
    box(container).style.setProperty("--psi-chart-axis-width", "0px");
    act(() => fire());
    expect(seen.at(-1)).toMatchObject({ axisWidth: 0, axisHeight: 16 });
  });

  it("is hidden from assistive technology", () => {
    const { container } = render(<Probe />);
    expect(container.querySelector("[data-psi-chart-layout]")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("a chart a server drew (D207)", () => {
  const css = readFileSync(join(__dirname, "chart.module.css"), "utf8");

  it("says that its layout is not read yet, until it is", () => {
    expect(renderToString(<Probe />)).toContain("data-psi-chart-unread");
    const { container } = render(<Probe />);
    expect(container.querySelector("[data-psi-chart-unread]")).toBeNull();
  });

  it("the stylesheet compares each token with the default the server drew with", () => {
    const names: Record<keyof ChartLayout, string> = {
      axisWidth: "axis-width", axisHeight: "axis-height", tickGap: "tick-gap", tickOffset: "tick-offset", plotPadding: "plot-padding", plotEnd: "plot-end",
    };
    for (const [key, name] of Object.entries(names)) {
      const px = DEFAULT_LAYOUT[key as keyof ChartLayout];
      expect(css).toContain(`max(var(--psi-chart-${name}) - ${px}px, ${px}px - var(--psi-chart-${name}))`);
    }
  });
});
