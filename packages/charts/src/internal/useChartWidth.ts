import { useCallback, useEffect, useState, type RefCallback } from "react";

/** The plot takes its container's width, or a fixed one. 0 until measured, so nothing is drawn on the server. The ref is a callback so a plot that mounts after the first render (data arriving after an empty state) is still measured. */
export function useChartWidth(fixed?: number): [RefCallback<HTMLDivElement>, number] {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [measured, setMeasured] = useState(0);
  const ref = useCallback((el: HTMLDivElement | null) => setNode(el), []);
  useEffect(() => {
    if (fixed !== undefined || !node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setMeasured(Math.floor(entry?.contentRect.width ?? 0)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, fixed]);
  return [ref, fixed ?? measured];
}
