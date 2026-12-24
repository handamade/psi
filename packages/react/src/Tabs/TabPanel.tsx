import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { hasTabStop } from "../internal/focus/tabStop.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { TabsContext, panelId, tabId, useTabsContext } from "./Tabs.js";
import styles from "./tabs.module.css";

export interface TabPanelProps {
  /** Pairs this panel with the `Tab` of the same value. */
  value: string;
  /** The view for this tab. Rendered even when unselected, then `hidden`; with
   * `lazy`, from its first selection on. */
  children: ReactNode;
  /** Render the content only once the panel has been selected (D204), for a
   * view that loads data or is costly to draw. From then on it stays, as every
   * panel's does. The panel itself is there from the start. @default false */
  lazy?: boolean;
  className?: string;
  /** Forwarded ref to the panel element. */
  ref?: Ref<HTMLDivElement>;
}

/** What can turn a Tab stop on or off. */
const WATCHED = ["tabindex", "disabled", "hidden", "inert", "href", "open", "contenteditable", "class", "style"];

/** One `role="tabpanel"` (D67).
 *
 * Every panel renders; unselected ones carry `hidden`. Returning null instead
 * would leave `aria-controls` on every unselected tab pointing at an element
 * that does not exist, and would throw away DOM state — a half-filled form in
 * a panel would lose its values on each tab switch. The cost is a heavier DOM
 * when panels are large; `lazy` puts it off until a panel is first selected
 * (D204).
 *
 * A panel is a Tab stop only while nothing in it is one (D204): text alone would
 * otherwise be out of the keyboard's reach.
 *
 * The panel's content does not see its Tabs (D132): it renders under an empty
 * TabsContext. Content is not part of the tab set, and a SegmentedControl in a
 * panel must not take itself for this tab set's tab list.
 *
 * Changed in 0.48.0: a panel that holds a field, a link or another Tab stop has
 * `tabIndex={-1}`, so Tab goes from the tab straight to it. It was a stop of its
 * own before. */
export function TabPanel({ value, children, lazy = false, className, ref }: TabPanelProps) {
  const ctx = useTabsContext("TabPanel");
  const selected = ctx.value === value;

  const [seen, setSeen] = useState(selected);
  if (selected && !seen) setSeen(true);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(panelRef, ref);
  const [holdsStop, setHoldsStop] = useState(false);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!selected || !panel) return;
    const look = () => setHoldsStop(hasTabStop(panel));
    look();
    // The content renders without its panel, so nothing here runs with it.
    const observer = new MutationObserver(look);
    observer.observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: WATCHED });
    // When something around the panel shows it, and when a width shows or hides
    // what it holds.
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(look);
    resized?.observe(panel);
    return () => {
      observer.disconnect();
      resized?.disconnect();
    };
  }, [selected]);

  return (
    <div
      ref={setRef}
      role="tabpanel"
      id={panelId(ctx.idPrefix, value)}
      aria-labelledby={tabId(ctx.idPrefix, value)}
      hidden={!selected}
      tabIndex={holdsStop ? -1 : 0}
      className={[styles.panel, className].filter(Boolean).join(" ")}
    >
      <TabsContext.Provider value={null}>{lazy && !seen ? null : children}</TabsContext.Provider>
    </div>
  );
}
