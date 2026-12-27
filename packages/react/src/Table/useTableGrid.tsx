import { useContext, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject, SyntheticEvent, TableHTMLAttributes } from "react";
import styles from "./table.module.css";
import { TableContainerContext } from "./TableContext.js";
import type { TableStore } from "./TableContext.js";
import { createTableGrid } from "./tableGrid.js";
import type { TableGrid } from "./tableGrid.js";

type Handlers = Pick<TableHTMLAttributes<HTMLTableElement>, "onKeyDown" | "onKeyDownCapture" | "onKeyUp" | "onFocus" | "onBlur" | "onMouseDown">;
const EVENTS = ["onKeyDown", "onKeyDownCapture", "onKeyUp", "onFocus", "onBlur", "onMouseDown"] as const;

/** Where Tab comes into a grid and goes out of it (D220). The controls in the cells
 * keep their own `tabindex`, so a row that arrives, or one that is not drawn, needs
 * nothing done to it. */
function Edge({ grid, ref }: { grid: TableGrid; ref: RefObject<HTMLSpanElement | null> }) {
  return <span ref={ref} tabIndex={0} className={styles.gridEdge} data-psi-table-grid-edge="" onFocus={grid.onEnter} />;
}

export function useTableGrid(on: boolean, table: RefObject<HTMLTableElement | null>, store: TableStore, own: Handlers) {
  const before = useRef<HTMLSpanElement>(null);
  const after = useRef<HTMLSpanElement>(null);
  const [grid] = useState(() =>
    createTableGrid({ table: () => table.current, before: () => before.current, after: () => after.current, toggleRow: store.toggle }),
  );
  const holdsGrid = useContext(TableContainerContext)?.holdsGrid;
  useLayoutEffect(() => (on ? holdsGrid?.() : undefined), [on, holdsGrid]);
  useLayoutEffect(() => {
    if (!on) return;
    grid.start();
    return grid.stop;
  }, [on, grid]);
  const { setRows } = grid;
  if (!on) return { setRows };
  // The app's handler first, so that it can keep a key for itself.
  const handlers: Handlers = {};
  for (const name of EVENTS) {
    const theirs = own[name] as ((event: SyntheticEvent) => void) | undefined;
    // It takes some keys before they get to `onKeyDown`, so it asks the app's first.
    const ours =
      name === "onKeyDownCapture"
        ? (event: SyntheticEvent) => grid.onKeyDownCapture(event as KeyboardEvent<HTMLTableElement>, own.onKeyDown)
        : (grid[name] as (event: SyntheticEvent) => void);
    handlers[name] = theirs
      ? (event: SyntheticEvent) => {
          theirs(event);
          ours(event);
        }
      : ours;
  }
  return { setRows, handlers, before: <Edge grid={grid} ref={before} />, after: <Edge grid={grid} ref={after} /> };
}
