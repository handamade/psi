import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode, Ref } from "react";
import { createPortal } from "react-dom";
import { subscribeModals, topmostOpenModal } from "../../Dialog/modalStack.js";

export type Politeness = "polite" | "assertive";

/** How long a line waits, in ms, counted again when a dialog opens or closes.
 * "Saved" is often announced by the handler that closes the dialog, and a
 * region that has just appeared must be known before its text changes. */
const WRITE_AFTER = 100;
/** How long it stays, as an announcement does in ToastProvider (D91). */
const DWELL = 1000;

export interface LineOptions {
  politeness?: Politeness;
  /** Who says it. A new line from the same source replaces its last one. */
  source?: object;
}

interface Line extends Required<Pick<LineOptions, "politeness">> {
  id: number;
  message: ReactNode;
  source?: object;
  /** The dialog it is said in; null for the page. */
  dialog: HTMLDialogElement | null;
}

export interface LineWriter {
  write: (message: ReactNode, options?: LineOptions) => void;
  /** Take back what this source has said or is about to say. */
  hush: (source: object) => void;
}

function Regions({ lines, ref }: { lines: Line[]; ref?: Ref<HTMLDivElement> }) {
  return (["polite", "assertive"] as const).map((politeness) => (
    <div
      key={politeness}
      ref={politeness === "polite" ? ref : undefined}
      className="psi-sr-only"
      aria-live={politeness}
      // D90: only the line that was added is read, not the ones beside it.
      aria-atomic="false"
      data-psi-live-region=""
    >
      {lines.filter((line) => line.politeness === politeness).map((line) => <div key={line.id}>{line.message}</div>)}
    </div>
  ));
}

/** D180: Psi's live regions, and the way to write to them. An open modal makes
 * the rest of the page inert, live regions included, so while a Psi Dialog is
 * open there is a second pair in the topmost one, and lines go there.
 *
 * `page: false` leaves out the pair on the page; a line that finds no dialog
 * open is then dropped. */
export function useLiveRegions({ page }: { page: boolean }): LineWriter & { regions: ReactNode } {
  const modal = useSyncExternalStore(subscribeModals, topmostOpenModal, () => null);
  const [lines, setLines] = useState<Line[]>([]);
  const pageRef = useRef<HTMLDivElement>(null);
  const waiting = useRef<Omit<Line, "dialog">[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dwelling = useRef(new Set<ReturnType<typeof setTimeout>>());
  const seq = useRef(0);

  const start = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      const top = topmostOpenModal();
      // Regions inside the open dialog already are where they can be heard.
      const dialog = top && !(pageRef.current && top.contains(pageRef.current)) ? top : null;
      const written = waiting.current.map((line) => ({ ...line, dialog }));
      waiting.current = [];
      if (written.length === 0 || (!dialog && !pageRef.current)) return;
      setLines((prev) => [...prev.filter((old) => !written.some((line) => line.source && line.source === old.source)), ...written]);
      const over = setTimeout(() => {
        dwelling.current.delete(over);
        setLines((prev) => prev.filter((old) => !written.some((line) => line.id === old.id)));
      }, DWELL);
      dwelling.current.add(over);
    }, WRITE_AFTER);
  }, []);

  const write = useCallback(
    (message: ReactNode, { politeness = "polite", source }: LineOptions = {}) => {
      waiting.current = waiting.current.filter((line) => !source || line.source !== source);
      waiting.current.push({ id: seq.current++, message, politeness, source });
      if (timer.current === undefined) start();
    },
    [start],
  );

  const hush = useCallback((source: object) => {
    waiting.current = waiting.current.filter((line) => line.source !== source);
    setLines((prev) => (prev.some((line) => line.source === source) ? prev.filter((line) => line.source !== source) : prev));
  }, []);

  // After the regions have moved: a line that waits, waits from now. It also
  // starts the timer again that StrictMode's second mount cleared.
  useEffect(() => {
    if (waiting.current.length > 0) start();
  }, [modal, start]);

  useEffect(() => {
    const over = dwelling.current;
    return () => {
      clearTimeout(timer.current);
      timer.current = undefined;
      for (const each of over) clearTimeout(each);
      // Activity hides and shows again: nothing old may be left standing.
      over.clear();
      setLines([]);
    };
  }, []);

  const regions = (
    <>
      {page && <Regions ref={pageRef} lines={lines.filter((line) => !line.dialog)} />}
      {modal && createPortal(<Regions lines={lines.filter((line) => line.dialog === modal)} />, modal)}
    </>
  );
  return useMemo(() => ({ write, hush, regions }), [write, hush, page, modal, lines]);
}
