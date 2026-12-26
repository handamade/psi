import { createContext, useContext, useId, useImperativeHandle, useMemo, useRef } from "react";
import type { ReactNode, Ref } from "react";
import styles from "./tabs.module.css";
import { useRovingStop } from "./useRovingStop.js";
import type { RovingEntry } from "./useRovingStop.js";
import { useMergedRef } from "../internal/useMergedRef.js";

export type TabsOrientation = "horizontal" | "vertical";

export interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
  orientation: TabsOrientation;
  /** Stable per-instance prefix, so two tab sets on one page never collide. */
  idPrefix: string;
  /** The value of the one tab that holds the list's tab stop (D93). Equal to
   * `value` when `value` names a registered tab, disabled or not; otherwise
   * the first enabled tab in document order (the first tab when all are
   * disabled), so a `value` that matches nothing still leaves the list
   * reachable. `Tab` reads this rather than recomputing it. Optional: a
   * hand-written provider that omits it gets `value`, as before D93. */
  tabStop?: string;
  /** Called by each `Tab` from a layout effect; returns the unregister.
   * Optional for the same reason as `tabStop`. */
  registerTab?: (entry: TabEntry) => () => void;
}

/** What a `Tab` tells its `Tabs`, so the provider can pick the tab stop. */
export type TabEntry = RovingEntry;

export const TabsContext = createContext<TabsContextValue | null>(null);

/** Throws rather than returning a default: a `Tab` outside `Tabs` would
 * silently render an unwired, unselectable button, and the failure would
 * surface far from its cause. */
export function useTabsContext(component: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error(
      `Psi ${component}: must be rendered inside <Tabs>. Tabs owns the selected ` +
        `value, the orientation and the ids that wire aria-controls and ` +
        `aria-labelledby together.`,
    );
  }
  return ctx;
}

/** What `handleRef` gives an app (D182). */
export interface TabsHandle {
  /** Moves focus to the tab of this value, scrolls it into view and gives it
   * the list's tab stop, as the arrow keys do. It does not select the tab: set
   * `value` for that. Returns false when no tab has the value; one added in
   * the same update exists only once an effect runs. */
  focusTab: (value: string) => boolean;
}

export interface TabsProps {
  /** Controlled selected tab, matched against each `Tab`/`TabPanel` value. A
   * value that matches no tab selects nothing, and the first enabled
   * tab holds the list's tab stop (D93); development builds warn. */
  value: string;
  /** Fires with the newly selected value; the consumer flips `value`. */
  onValueChange: (value: string) => void;
  /** Axis of the tab list, which also picks the arrow keys. @default "horizontal" */
  orientation?: TabsOrientation;
  /** A `TabList` and one `TabPanel` per tab. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the wrapper `<div>`. */
  ref?: Ref<HTMLDivElement>;
  /** Ref to a handle whose `focusTab(value)` moves focus to a tab (D182), for
   * example to the first tab that holds an error. It does not select the tab;
   * set `value` as well to do both. */
  handleRef?: Ref<TabsHandle>;
}

/** Tab set root (D67) — holds no selection state of its own, as Dialog, Menu
 * and Table hold none: `value` and `onValueChange` are required and there is no
 * `defaultValue`.
 *
 * Values are strings rather than indices because an index breaks the moment a
 * tab is inserted, and real tab sets map to ids. `Tab` and `TabPanel` pair by
 * value, so their source order need not match.
 *
 * Activation is automatic: arrow keys move focus and selection together. That
 * is the APG default where panel content is already available, and manual
 * activation is deliberately not offered as a mode — a consumer for whom
 * activating a panel is expensive already controls what the panel renders.
 *
 * `--psi-tabs-panel-gap` is the space from a horizontal list to its panel: 16px,
 * or 12px under `data-psi-density="compact"` (D225). It moves nothing else.
 *
 * Changed in 0.50.0: that space is 12px in compact density. It was 16px. To keep
 * it, set `--psi-tabs-panel-gap: 1rem` on the `Tabs`. */
export function Tabs({
  value,
  onValueChange,
  orientation = "horizontal",
  children,
  className,
  ref,
  handleRef,
}: TabsProps) {
  const idPrefix = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(rootRef, ref);
  // D93: the tab-stop decision lives in the provider; useRovingStop (D132)
  // holds it so a standalone SegmentedControl shares it.
  const { tabStop, register: registerTab } = useRovingStop(value, "Tabs", "tab");

  const ctx = useMemo<TabsContextValue>(
    () => ({ value, onValueChange, orientation, idPrefix, tabStop, registerTab }),
    [value, onValueChange, orientation, idPrefix, tabStop, registerTab],
  );

  // By id, so a Tab and a Segment are both found and a nested tab set with the
  // same values is not.
  useImperativeHandle(
    handleRef,
    () => ({
      focusTab(target) {
        const tabs = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []).filter(
          (el) => el.id === tabId(idPrefix, el.dataset.value ?? ""),
        );
        const tab = tabs.find((el) => el.dataset.value === target);
        if (!tab) return false;
        for (const other of tabs) other.tabIndex = other === tab ? 0 : -1;
        tab.focus();
        return true;
      },
    }),
    [idPrefix],
  );

  return (
    <TabsContext.Provider value={ctx}>
      <div
        ref={setRef}
        className={[styles.tabs, className].filter(Boolean).join(" ")}
        data-orientation={orientation}
      >
        {children}
      </div>
    </TabsContext.Provider>
  );
}

/** Ids are derived from the value so a tab and its panel find each other
 * without the consumer wiring anything, and stay unique across tab sets. */
export function tabId(prefix: string, value: string): string {
  return `${prefix}tab-${value}`;
}

export function panelId(prefix: string, value: string): string {
  return `${prefix}panel-${value}`;
}
