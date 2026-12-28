import { useLayoutEffect, useRef } from "react";
import type { MouseEvent, RefObject } from "react";
import styles from "./table.module.css";
import type { TableColumnToolsContextValue } from "./TableContext.js";
import type { ColumnLimits, ColumnPlace } from "./tableColumnTools.js";
import { HANDLE } from "./tableGrid.js";

/** The keys that move a column, for `aria-keyshortcuts`. */
export const MOVE_KEYS = "Alt+ArrowLeft Alt+ArrowRight";

/** The limits without a `minWidth` and a `maxWidth`, in px. */
const LEAST = 64;
const MOST = 800;

/** A first width outside them moves them. */
export function limitsOf(minWidth: number | undefined, maxWidth: number | undefined, first: number | undefined): ColumnLimits {
  const min = minWidth ?? Math.min(LEAST, first ?? LEAST);
  return { min, max: Math.max(min, maxWidth ?? Math.max(MOST, first ?? MOST)) };
}

const stop = (event: MouseEvent) => event.stopPropagation();

/** The handle at the end of a header cell that changes its column's width (D222), an
 * ARIA separator with a value, as `Split`'s is. Until the page says which column it is
 * on, it is only its line: a server's page has no control that does nothing. */
export function TableColumnHandle({ context, place, limits, ownWidth, hadFocus, id, labelledBy }: {
  context: TableColumnToolsContextValue;
  place: ColumnPlace | null | undefined;
  limits: ColumnLimits;
  /** The header cell has a width itself, to go back to. */
  ownWidth: boolean;
  /** Set when the handle goes away with the focus on it (D239). */
  hadFocus: RefObject<boolean>;
  id: string;
  /** Of the header. */
  labelledBy: string;
}) {
  const { tools, movable, resizeLabel, widthText } = context;
  const { min, max } = limits;
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    // Before the page lets go of it, which is when the focus would be gone.
    return () => {
      if (el && el.ownerDocument.activeElement === el) hadFocus.current = true;
    };
  }, [hadFocus, place === undefined || place === null]);
  const mark = { [HANDLE]: "", id, className: styles.columnHandle, "data-last": place?.isLast || undefined };
  if (!place) return <span {...mark} />;
  return (
    <span
      {...mark}
      ref={ref}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={resizeLabel}
      aria-labelledby={`${id} ${labelledBy}`}
      aria-valuenow={place.width}
      aria-valuemin={Math.min(min, place.width)}
      aria-valuemax={Math.max(max, place.width)}
      aria-valuetext={widthText(place.width)}
      aria-keyshortcuts={movable ? MOVE_KEYS : undefined}
      onPointerDown={(event) => tools.dragWidth(event, limits)}
      // Its default is to select text, also in an engine that sends it after a
      // prevented pointerdown; and a grid would give the focus to the cell.
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={(event) => tools.keyWidth(event, limits, ownWidth)}
      onDoubleClick={(event) => {
        stop(event);
        tools.resetWidth(event.currentTarget, ownWidth);
      }}
      onClick={stop}
      // A width in % is another one since the page changed.
      onFocus={tools.locate}
    />
  );
}
