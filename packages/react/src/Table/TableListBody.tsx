import { useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref, RefObject } from "react";
import styles from "./table.module.css";
import { TableContainerContext, TableListedRowContext, TableRowsContext } from "./TableContext.js";
import type { TableListContextValue, TableListedRow } from "./TableContext.js";
import { idOf, isGroup } from "./tableList.js";
import type { TableList } from "./tableList.js";
import { afterBlur } from "../internal/gridKeys.js";
import { useRowsInView } from "../internal/rowsInView/useRowsInView.js";
import { useMergedRef } from "../internal/useMergedRef.js";

/** The rows that are drawn, without the empty ones that hold the room of the rest. */
const drawnIn = (body: HTMLElement): HTMLElement[] =>
  [...(body as HTMLTableSectionElement).rows].filter((row) => row.getAttribute("aria-hidden") !== "true");

/** The height that the style sheet gives a row, which the density changes. */
const ruleIn = (body: HTMLElement): string => {
  const table = body.closest<HTMLTableElement>("table")!;
  return getComputedStyle(table).getPropertyValue(`--psi-table-${table.dataset.size}-row-height`);
};

const EVEN = "data-psi-table-even";

/** A row's place in the list. It says it itself, also after it has left the page. */
const placeOf = (row: Element, before: number): number => Number(row.getAttribute("aria-rowindex")) - 1 - before;

/** Tells a row of the list what it is. The row renders for it when its place changes,
 * and none of its cells do. */
function ListedRow({ id, place, level, group, position, setSize, children }: TableListedRow & { children: ReactNode }) {
  const value = useMemo(() => ({ id, place, level, group, position, setSize }), [id, place, level, group, position, setSize]);
  return <TableListedRowContext.Provider value={value}>{children}</TableListedRowContext.Provider>;
}

/** Holds the room of rows that are not drawn. */
function Gap({ height }: { height: number }) {
  return (
    <tr aria-hidden="true" className={styles.gap}>
      <td style={{ height }} />
    </tr>
  );
}

/** The id of the row that holds the focus, which stays drawn (D221). A ref, because
 * a move from row to row draws nothing: it is read when something else does. It is
 * let go when the focus goes somewhere else on the page, and not while a dialog that
 * the row opened has it. */
function useFocusedRow(body: TableListContextValue["body"], idAt: (row: Element) => string | undefined, left: () => void) {
  const id = useRef<string | null>(null);
  const latest = useRef({ idAt, left });
  useLayoutEffect(() => {
    latest.current = { idAt, left };
  });
  useLayoutEffect(() => {
    const el = body.current!;
    // Once the focus is where it goes. A row that left the page on the way there would
    // look like a focus that was lost, and the grid would take it back.
    const letGo = () =>
      setTimeout(() => {
        if (id.current === null || el.contains(el.ownerDocument.activeElement)) return;
        id.current = null;
        latest.current.left();
      });
    const take = (target: EventTarget | null) => {
      let row = (target as Element | null)?.closest("tr") ?? null;
      while (row && row.parentElement !== el) row = row.parentElement!.closest("tr");
      const now = row && latest.current.idAt(row);
      if (now) id.current = now;
    };
    const onFocusIn = (event: FocusEvent) => take(event.target);
    const onFocusOut = (event: FocusEvent) =>
      afterBlur({ target: event.target as Element, relatedTarget: event.relatedTarget }, el, letGo, () => {
        if (!el.contains(el.ownerDocument.activeElement)) letGo();
      });
    take(el.ownerDocument.activeElement);
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    return () => {
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
    };
  }, [body]);
  return id;
}

interface TableListBodyProps extends TableListContextValue, Omit<HTMLAttributes<HTMLTableSectionElement>, "children"> {
  draw: (id: string, index: number) => ReactNode;
  ref?: Ref<HTMLTableSectionElement>;
}

/** The `<tbody>` of a table with `rows` (D221): the rows in view, the one with the
 * focus, and the room of the others. */
export function TableListBody({ list, estimate, rowHeight, before, body, connect, draw, className, style, ref, ...rest }: TableListBodyProps) {
  const { rows, levels } = list;
  const setRef = useMergedRef(body, ref);
  const hint = useRef(-1);
  const focused = useFocusedRow(
    body,
    (row) => {
      const at = rows[placeOf(row, before)];
      return at === undefined ? undefined : idOf(at);
    },
    () => refresh(),
  );
  const kept = focused.current === null ? -1 : list.indexOf(focused.current, hint.current);
  const { places, size, uneven, reveal, refresh } = useRowsInView({ root: body, count: rows.length, estimate, drawnIn, ruleIn, evenBy: EVEN, kept });
  useLayoutEffect(() => {
    hint.current = kept;
  });

  // The keys of a grid go over the whole list. Made once; what it reads is the latest.
  const latest = useRef({ list, before, reveal });
  useLayoutEffect(() => {
    latest.current = { list, before, reveal };
  });
  const { grid, tree } = useContext(TableRowsContext);
  useLayoutEffect(() => {
    if (!grid) return;
    const table = () => body.current!.closest("table")!;
    const outside = () => table().rows.length - body.current!.rows.length;
    const at = (index: number) => {
      const { list, before, reveal } = latest.current;
      const place = index - before;
      if (place < 0) return table().rows[index] ?? null;
      if (place >= list.rows.length) return table().rows[index - list.rows.length + body.current!.rows.length] ?? null;
      const drawn = () => body.current!.querySelector<HTMLTableRowElement>(`:scope > tr[aria-rowindex="${index + 1}"]`);
      const row = drawn();
      if (row) return row;
      reveal(place);
      return drawn();
    };
    connect({
      count: () => outside() + latest.current.list.rows.length,
      // Every row of the table says its place, the header's too.
      indexOf: (row) => Number(row.getAttribute("aria-rowindex")) - 1,
      at,
      drawn: false,
      withId(id) {
        const place = latest.current.list.indexOf(id);
        return place === -1 ? null : at(place + latest.current.before);
      },
      parentOf(index) {
        const { list, before } = latest.current;
        const place = index - before;
        const parent = place < 0 || place >= list.rows.length ? -1 : list.parentOf(place);
        return parent === -1 ? -1 : parent + before;
      },
    });
    return () => connect(null);
  }, [grid, body, connect]);

  const drawn: ReactNode[] = [];
  let next = 0;
  for (const place of places) {
    // Named by where it is, so that React moves no row for a gap that comes or goes:
    // the row with the focus would lose it for a moment.
    if (place > next) drawn.push(<Gap key={next === 0 ? "above" : "between"} height={(place - next) * size} />);
    const id = idOf(rows[place]);
    const among = tree ? list.amongOf(place) : undefined;
    drawn.push(
      <ListedRow key={`row ${id}`} id={id} place={before + place + 1} level={levels?.[place]} group={isGroup(rows[place])} position={among?.position} setSize={among?.setSize}>
        {draw(id, place)}
      </ListedRow>,
    );
    next = place + 1;
  }
  if (rows.length > next) drawn.push(<Gap key="below" height={(rows.length - next) * size} />);

  return (
    <tbody
      {...rest}
      ref={setRef}
      className={[styles.body, styles.inView, rowHeight !== undefined && styles.ownHeight, className].filter(Boolean).join(" ")}
      style={{ ...(rowHeight !== undefined && { "--_psi-table-row-height": `${rowHeight}px` }), ...(uneven && { "--_psi-table-row-even": `${size}px` }), ...style } as CSSProperties}
      {...{ [EVEN]: uneven ? "" : undefined }}
    >
      <TableContainerContext.Provider value={undefined}>{drawn}</TableContainerContext.Provider>
    </tbody>
  );
}

/** Numbers the rows outside the list, the header's first of all, for `aria-rowindex`
 * and `aria-rowcount` (D221). By the page, because a header can come from a component
 * of the app's own. */
export function useOuterRows(table: RefObject<HTMLTableElement | null>, body: TableListContextValue["body"], list: TableList | undefined): { before: number; count: number } {
  // A server knows of no header yet, and nearly every table has one row of it.
  const [outer, setOuter] = useState({ before: 1, count: 1 });
  const on = list !== undefined;
  const warned = useRef(false);
  const listed = list?.rows.length ?? 0;
  const numbered = useRef(new Set<Element>());
  const number = () => {
    if (!on) return;
    // An empty list may have a body that says so in its place.
    if (!body.current && listed > 0) {
      if (process.env.NODE_ENV !== "production" && !warned.current) {
        warned.current = true;
        console.warn("Psi Table: `rows` is set, and no TableBody has a function that draws them. Give it one, `{(id) => <OrderRow id={id} />}`, or leave `rows` out.");
      }
      return;
    }
    let before = 0;
    let count = 0;
    for (const row of table.current!.rows) {
      if (row.parentElement === body.current) continue;
      const past = body.current !== null && Boolean(body.current.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING);
      count++;
      if (!past) before++;
      const place = String(count + (past ? listed : 0));
      if (row.getAttribute("aria-rowindex") !== place) row.setAttribute("aria-rowindex", place);
      numbered.current.add(row);
    }
    if (outer.before !== before || outer.count !== count) setOuter({ before, count });
  };
  const renumber = useRef(number);
  useLayoutEffect(() => {
    renumber.current = number;
    number();
  });
  // A header row that comes from a component of the app's own renders nothing here.
  useLayoutEffect(() => {
    if (!on || typeof MutationObserver === "undefined") return;
    const el = table.current!;
    const sections = new MutationObserver((records) => {
      if (records.some((record) => record.target === el)) watch();
      renumber.current();
    });
    const watch = () => {
      sections.disconnect();
      sections.observe(el, { childList: true });
      for (const section of [el.tHead, el.tFoot, ...el.tBodies]) {
        if (section && section !== body.current) sections.observe(section, { childList: true });
      }
    };
    watch();
    return () => sections.disconnect();
  }, [on, table, body]);
  useLayoutEffect(() => {
    if (!on) return;
    // Those of the list are React's, which would not write them again.
    const rows = numbered.current;
    return () => {
      for (const row of rows) row.removeAttribute("aria-rowindex");
      rows.clear();
    };
  }, [on]);
  return outer;
}
