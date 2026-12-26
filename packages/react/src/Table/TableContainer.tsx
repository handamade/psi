import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./table.module.css";
import { TableContainerContext, TableViewContext } from "./TableContext.js";
import { useMergedRef } from "../internal/useMergedRef.js";

export interface TableContainerProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Caps the height, so the table scrolls inside and a `stickyHeader` stays
   * at the top. A number is px; a string is any CSS length (`"60vh"`, or `"100%"`
   * of a pane that has a height).
   *
   * Changed in 0.50.0: the border is part of it, so `"100%"` fits its pane. A number
   * gives a box 2px less high than before; add 2 to keep the old height. So does a size
   * set through `style` or a class (D220). */
  maxBlockSize?: number | string;
  /** One `Table`. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

const NO_NAME_WARNING =
  "Psi TableContainer: no TableCaption inside and no aria-label or aria-labelledby; the scrolling region has no name.";

/** A scrolling region for a wide or long `Table` (D126): scrolls both ways,
 * keeps a `stickyHeader` at its top, and draws the table's frame and corner
 * itself. A tab stop (`role="region"`, `tabIndex={0}`) so the keyboard can
 * scroll it, except around a `Table` with `grid`, whose own keys do. Named by the table's `TableCaption` unless you pass
 * `aria-label` or `aria-labelledby`. Remaining attributes land on the `<div>`.
 *
 * Changed in 0.48.0: it is `position: relative`, so hidden text in its cells no
 * longer makes the page longer than it looks; an absolutely positioned element of
 * yours inside it is now placed against it. It prints whole, not only the
 * part in view (D200). */
export function TableContainer({
  maxBlockSize,
  children,
  className,
  style,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...rest
}: TableContainerProps) {
  const offeredId = useId();
  const node = useRef<HTMLDivElement | null>(null);
  const [captionId, setCaptionId] = useState<string | undefined>(undefined);
  const [headSize, setHeadSize] = useState<number | undefined>(undefined);
  const [pinSize, setPinSize] = useState<number | undefined>(undefined);
  const [grids, setGrids] = useState(0);
  const warned = useRef(false);
  // An empty string names nothing: treat it as absent.
  const ownLabel = ariaLabel || undefined;
  const ownLabelledBy = ariaLabelledBy || undefined;
  const ownName = ownLabel !== undefined || ownLabelledBy !== undefined;

  const setRef = useMergedRef(node, ref);

  // The caption registers its id (and withdraws it on unmount), so a caption
  // that arrives with data, changes its id or goes away is followed without
  // this component re-rendering first. Stable, so captions don't re-run.
  const context = useMemo(
    () => ({
      offeredId,
      register: setCaptionId,
      setHeadSize,
      setPinSize,
      holdsGrid: () => {
        setGrids((n) => n + 1);
        return () => setGrids((n) => n - 1);
      },
    }),
    [offeredId],
  );

  // The width of the visible part, measured only while a sticky caption or an
  // open row's detail asks for it (D200).
  const [viewers, setViewers] = useState(0);
  const [viewSize, setViewSize] = useState<number | undefined>(undefined);
  const watchView = useCallback(() => {
    setViewers((n) => n + 1);
    return () => setViewers((n) => n - 1);
  }, []);
  const watched = viewers > 0;
  useLayoutEffect(() => {
    const el = node.current;
    if (!watched || !el) return;
    const measure = () => setViewSize(el.clientWidth);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      setViewSize(undefined);
    };
  }, [watched]);

  // Dev warning, once after mount. The DOM is read here (not the registered
  // id) so it stays free of a first-render false alarm. The ref keeps it to
  // one under StrictMode, which runs mount effects twice but keeps refs (D128).
  useLayoutEffect(() => {
    if (process.env.NODE_ENV === "production" || ownName || warned.current) return;
    warned.current = true;
    if (!node.current?.querySelector(":scope > table > caption")) console.warn(NO_NAME_WARNING);
  }, []);

  // A sticky header's measured size, as a private custom property the
  // stylesheet turns into scroll-padding-block-start (D128), so a focused row
  // scrolls clear of the header instead of under it.
  const sized = {
    ...(headSize === undefined ? undefined : { "--_psi-table-head-size": `${headSize}px` }),
    ...(pinSize === undefined ? undefined : { "--_psi-table-pin-size": `${pinSize}px` }),
    ...(viewSize === undefined ? undefined : { "--_psi-table-view-size": `${viewSize}px` }),
    ...style,
    ...(maxBlockSize === undefined
      ? undefined
      : { maxBlockSize: typeof maxBlockSize === "number" ? `${maxBlockSize}px` : maxBlockSize }),
  } as CSSProperties;

  return (
    <TableContainerContext.Provider value={context}>
      <div
        {...rest}
        ref={setRef}
        role="region"
        tabIndex={grids > 0 ? -1 : 0}
        aria-label={ownLabel}
        aria-labelledby={ownLabelledBy ?? (ownLabel !== undefined ? undefined : captionId || undefined)}
        className={[styles.container, className].filter(Boolean).join(" ")}
        style={sized}
      >
        <TableViewContext.Provider value={watchView}>{children}</TableViewContext.Provider>
      </div>
    </TableContainerContext.Provider>
  );
}
