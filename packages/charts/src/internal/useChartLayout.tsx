import { useCallback, useLayoutEffect, useState, type Ref, type RefCallback } from "react";
import styles from "./chart.module.css";

/** The plot's layout in px, from the --psi-chart-* tokens of the same names (D196). */
export interface ChartLayout {
  /** The least room for the value axis' labels. */
  axisWidth: number;
  /** Room for the labels under the plot. */
  axisHeight: number;
  /** From a label beside the plot to the plot. */
  tickGap: number;
  /** From the plot to the baseline of a label under it. */
  tickOffset: number;
  /** Above the plot, and after a vertical bar chart's. */
  plotPadding: number;
  /** After the plot. */
  plotEnd: number;
}

export const DEFAULT_LAYOUT: ChartLayout = { axisWidth: 56, axisHeight: 24, tickGap: 8, tickOffset: 16, plotPadding: 8, plotEnd: 16 };

/** Which property of the probe's box carries each token; the same list is in chart.module.css. */
const CARRIED: Record<keyof ChartLayout, "width" | "height" | "paddingTop" | "paddingRight" | "paddingBottom" | "paddingLeft"> = {
  axisWidth: "width", axisHeight: "height", tickGap: "paddingTop", tickOffset: "paddingRight", plotPadding: "paddingBottom", plotEnd: "paddingLeft",
};

function read(el: HTMLElement): ChartLayout {
  const css = getComputedStyle(el);
  // Without the tokens a padding computes to 0, not to nothing: the defaults then, whole.
  if (css.getPropertyValue("--psi-chart-axis-width") === "") return DEFAULT_LAYOUT;
  const layout = { ...DEFAULT_LAYOUT };
  for (const key of Object.keys(CARRIED) as (keyof ChartLayout)[]) {
    const px = Number.parseFloat(css[CARRIED[key]]);
    if (Number.isFinite(px)) layout[key] = px;
  }
  return layout;
}

/** On the probe of a chart whose layout no script has read (D207). A constant in the render, so React never puts it back. */
const UNREAD = "data-psi-chart-unread";

const same = (a: ChartLayout, b: ChartLayout) => (Object.keys(a) as (keyof ChartLayout)[]).every((k) => a[k] === b[k]);

/** The layout tokens where the chart stands, for a plot drawn by script (D196). The browser resolves them into the box of a hidden element, so a density, a theme or an app's own value all count, and an observer on that box draws the chart again when the box changes size. */
export function useChartLayout(): [RefCallback<HTMLSpanElement>, ChartLayout] {
  const [node, setNode] = useState<HTMLSpanElement | null>(null);
  const [layout, setLayout] = useState(DEFAULT_LAYOUT);
  const ref = useCallback((el: HTMLSpanElement | null) => setNode(el), []);
  // Before the first paint, but for one case: a chart with a fixed width that a server drew has the default layout until this runs. The mark hides it where that is not the page's layout (D207).
  useLayoutEffect(() => {
    if (!node) return;
    node.parentElement?.removeAttribute(UNREAD);
    const update = () => {
      const next = read(node);
      setLayout((now) => (same(now, next) ? now : next));
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node, { box: "border-box" });
    return () => observer.disconnect();
  }, [node]);
  return [ref, layout];
}

/** The element useChartLayout reads. It takes no room and shows nothing. */
export function LayoutProbe({ probeRef }: { probeRef: Ref<HTMLSpanElement> }) {
  return (
    <span className={styles.layout} aria-hidden="true" data-psi-chart-layout="" {...{ [UNREAD]: "" }}>
      <span ref={probeRef} />
    </span>
  );
}
