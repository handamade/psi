import { useEffect, useLayoutEffect, useState } from "react";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { DWELL } from "../internal/announcer/useLiveRegions.js";
import type { ColumnTools, ColumnToolsState } from "./tableColumnTools.js";

/** Keeps the tools in step with the table, and says each move (D222). Rendered after
 * the `<table>`, so its effects run once every header cell is on the page. */
export function TableColumnSync({ tools, table, movable, movedLabel, ...state }: Omit<ColumnToolsState, "say"> & {
  tools: ColumnTools;
  table: () => HTMLTableElement | null;
  movable: boolean;
  movedLabel: (column: string, position: number, count: number) => string;
}) {
  const voice = useVoice(undefined);
  const [line, setLine] = useState<{ text: string; id: number } | null>(null);
  const say = (column: string, position: number, count: number) => {
    const text = movedLabel(column, position, count);
    if (voice.ownRegion) setLine((was) => ({ text, id: (was?.id ?? 0) + 1 }));
    else voice.say(text);
  };
  useEffect(() => {
    if (!line) return;
    const over = setTimeout(() => setLine(null), DWELL);
    return () => clearTimeout(over);
  }, [line]);

  useLayoutEffect(() => tools.update({ ...state, say }));
  useLayoutEffect(() => tools.locate(), [tools, state.shown, state.leads, state.pinned]);
  // A header cell can come from a component that renders by itself, and the whole head
  // later than the table.
  useLayoutEffect(() => {
    const el = table();
    if (!el || typeof MutationObserver === "undefined") return;
    let head: HTMLTableSectionElement | null = null;
    const watchHead = () => {
      if (el.tHead === head) return;
      head = el.tHead;
      if (head) cells.observe(head, { childList: true, subtree: true });
    };
    const cells = new MutationObserver(() => {
      watchHead();
      tools.locate();
    });
    cells.observe(el, { childList: true });
    watchHead();
    return () => cells.disconnect();
  }, [tools, table]);
  useLayoutEffect(() => () => tools.stop(), [tools]);

  if (!movable || !voice.ownRegion) return null;
  return (
    <div className="psi-sr-only" role="status" data-psi-table-moves="">
      {/* A new element each time: the same line twice is read twice. */}
      {line && <span key={line.id}>{line.text}</span>}
    </div>
  );
}
