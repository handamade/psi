import { useEffect } from "react";
import type { ReactNode, Ref } from "react";
import { useTabsContext } from "./Tabs.js";
import styles from "./tabs.module.css";

export interface TabsBarProps {
  /** One tab list (a `TabList` or a `SegmentedControl`) and anything beside
   * it: a title, a legend, actions. Items keep source order. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** A row that holds a `Tabs` set's tab list beside other content (D165), such
 * as a chart's title and its Chart/Table switch. A plain `<div>` with no role,
 * outside every `TabPanel`, so the list inside still reads its `Tabs`. A
 * `TabList` inside it gives its underline to the whole bar. Horizontal only. */
export function TabsBar({ children, className, ref }: TabsBarProps) {
  const { orientation } = useTabsContext("TabsBar");

  useEffect(() => {
    if (orientation !== "vertical" || process.env.NODE_ENV === "production") return;
    console.warn(
      "Psi TabsBar: a bar is horizontal only. In a vertical Tabs it renders as a plain block; " +
        "put the title outside Tabs instead.",
    );
  }, [orientation]);

  return (
    <div
      ref={ref}
      data-orientation={orientation}
      className={[styles.bar, className].filter(Boolean).join(" ")}
    >
      {children}
    </div>
  );
}
