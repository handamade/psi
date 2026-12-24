import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode, Ref } from "react";
import { createPortal } from "react-dom";
import { isPsiModal, subscribeModals, tellSubscribers, topmostModal } from "../../Dialog/modalStack.js";
import { useLatestRef } from "../focus/focusReturn.js";

export type Politeness = "polite" | "assertive";

/** How long a line waits, in ms, counted again when a dialog opens or closes.
 * "Saved" is often announced by the handler that closes the dialog, and a
 * region that has just appeared must be known before its text changes. */
export const WRITE_AFTER = 100;
/** How long it stays, as an announcement does in ToastProvider (D91). */
export const DWELL = 1000;
/** How often in a row a line may wait again because the modal on top changed. */
const MOST_MOVES = 5;

export interface LineOptions {
  politeness?: Politeness;
  /** Who says it. A new line from the same source replaces its last one. */
  source?: object;
  /** Asked when the line is due, not when it is handed over: true leaves it out. */
  unless?: () => boolean;
}

interface Line extends Required<Pick<LineOptions, "politeness">> {
  id: number;
  message: ReactNode;
  source?: object;
  unless?: () => boolean;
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
      // React Aria hides all but this from assistive tech under its overlays.
      data-react-aria-top-layer="true"
    >
      {lines.filter((line) => line.politeness === politeness).map((line) => <div key={line.id}>{line.message}</div>)}
    </div>
  ));
}

/** D180: Psi's live regions, and the way to write to them. An open modal makes
 * the rest of the page inert, live regions included, so while a Psi Dialog is
 * open there is a second pair in the topmost one, and lines go there. D190: or
 * in another library's modal over it, once a line is due and finds it there.
 *
 * `page: false` has the pair on the page only while a dialog is open and just
 * after, for a line whose dialog closed before it was written. */
export function useLiveRegions({ page }: { page: boolean }): LineWriter & { regions: ReactNode } {
  const modal = useSyncExternalStore(subscribeModals, topmostModal, () => null);
  const modalRef = useLatestRef(modal);
  // In another library's modal, an element of our own: that library may empty
  // its dialog, and React must still find what it put there.
  const host = useMemo(() => (modal && !isPsiModal(modal) ? modal.ownerDocument.createElement("div") : modal), [modal]);
  const hostRef = useLatestRef(host);
  useLayoutEffect(() => {
    if (!modal || !host || host === modal) return;
    modal.append(host);
    return () => host.remove();
  }, [modal, host]);
  const [lines, setLines] = useState<Line[]>([]);
  const [held, setHeld] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const waiting = useRef<Omit<Line, "dialog">[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dwelling = useRef(new Set<ReturnType<typeof setTimeout>>());
  const seq = useRef(0);
  const moves = useRef(0);

  const start = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      const top = topmostModal();
      // Regions inside the open dialog already are where they can be heard.
      const dialog = top && !(pageRef.current && top.contains(pageRef.current)) ? top : null;
      // D190: nothing reports another library's modal. Move the regions there,
      // and wait again, so that they are known before their text changes.
      const elsewhere = dialog !== null && dialog !== modalRef.current;
      const emptied = dialog !== null && !elsewhere && hostRef.current !== dialog && !hostRef.current?.isConnected;
      if ((elsewhere || emptied) && moves.current < MOST_MOVES) {
        moves.current++;
        if (elsewhere) tellSubscribers();
        else if (hostRef.current) dialog.append(hostRef.current);
        return start();
      }
      moves.current = 0;
      const written = waiting.current.filter((line) => !line.unless?.()).map((line) => ({ ...line, dialog }));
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
    (message: ReactNode, { politeness = "polite", source, unless }: LineOptions = {}) => {
      waiting.current = waiting.current.filter((line) => !source || line.source !== source);
      waiting.current.push({ id: seq.current++, message, politeness, source, unless });
      if (timer.current === undefined) start();
    },
    [start],
  );

  const hush = useCallback((source: object) => {
    waiting.current = waiting.current.filter((line) => line.source !== source);
    setLines((prev) => (prev.some((line) => line.source === source) ? prev.filter((line) => line.source !== source) : prev));
  }, []);

  useEffect(() => {
    // Said there already: the dialog's next pair must not start with it.
    setLines((prev) => (prev.some((line) => line.dialog && line.dialog !== modal) ? prev.filter((line) => !line.dialog || line.dialog === modal) : prev));
    if (modal) return setHeld(true);
    if (!held) return;
    const over = setTimeout(() => setHeld(false), WRITE_AFTER + DWELL + WRITE_AFTER);
    return () => clearTimeout(over);
  }, [modal, held]);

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
      moves.current = 0;
      for (const each of over) clearTimeout(each);
      // Activity hides and shows again: nothing old may be left standing.
      over.clear();
      setLines([]);
    };
  }, []);

  const regions = (
    <>
      {(page || held) && <Regions ref={pageRef} lines={lines.filter((line) => !line.dialog)} />}
      {host && createPortal(<Regions lines={lines.filter((line) => line.dialog === modal)} />, host)}
    </>
  );
  return useMemo(() => ({ write, hush, regions }), [write, hush, page, held, modal, host, lines]);
}
