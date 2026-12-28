import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { HOVER_DELAY_MS, TooltipPopup } from "../Tooltip/Tooltip.js";
import { useEscapeToDismiss } from "../internal/popup/useEscapeToDismiss.js";
import { entryName, railEntryOf } from "./rail.js";

/** The entry whose name shows. A ref of its own per showing: the popup reads
 * its anchor through one, also while it leaves. */
interface Shown {
  key: number;
  anchorRef: RefObject<HTMLElement | null>;
  text: string;
  /** It is on its way out (D231). */
  leaving?: boolean;
  /** An `anchor-name` the entry had already, as a menu's trigger does. */
  ownAnchorName: string;
}

const leave = (now: Shown | null) => (now && !now.leaving ? { ...now, leaving: true } : now);

/** The names of a rail's entries, on hover and on focus (D188). One set of
 * listeners on the sidebar and one popup: the entries are the app's, and
 * wrapping each in a `Tooltip` would change their markup. The popup is hidden
 * from assistive technology, because the entry still has its name. */
export function RailHints({ sidebarRef }: { sidebarRef: RefObject<HTMLElement | null> }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const counter = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const hide = () => {
    window.clearTimeout(timer.current);
    setShown(leave);
  };

  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar) return;
    const show = (entry: HTMLElement) => {
      window.clearTimeout(timer.current);
      const text = entryName(entry);
      setShown((now) => {
        if (now?.anchorRef.current === entry) return now.leaving ? { ...now, leaving: false } : now;
        if (!text) return null;
        counter.current += 1;
        const ownAnchorName = entry.style.getPropertyValue("anchor-name");
        return { key: counter.current, anchorRef: { current: entry }, text, ownAnchorName };
      });
    };
    const onOver = (event: Event) => {
      const entry = railEntryOf(event.target, sidebar);
      // Between two entries, and on the hint itself, what shows stays (WCAG
      // 1.4.13 hoverable).
      window.clearTimeout(timer.current);
      if (entry) timer.current = window.setTimeout(() => show(entry), HOVER_DELAY_MS);
    };
    const onFocusIn = (event: Event) => {
      const entry = railEntryOf(event.target, sidebar);
      if (entry) show(entry);
    };
    const onLeave = () => {
      window.clearTimeout(timer.current);
      setShown(leave);
    };
    sidebar.addEventListener("mouseover", onOver);
    sidebar.addEventListener("mouseleave", onLeave);
    sidebar.addEventListener("focusin", onFocusIn);
    sidebar.addEventListener("focusout", onLeave);
    return () => {
      window.clearTimeout(timer.current);
      sidebar.removeEventListener("mouseover", onOver);
      sidebar.removeEventListener("mouseleave", onLeave);
      sidebar.removeEventListener("focusin", onFocusIn);
      sidebar.removeEventListener("focusout", onLeave);
    };
  }, [sidebarRef]);

  // The popup names its anchor in the entry's style. Keep a name the entry had,
  // and leave the entry as it was.
  const { anchorRef, ownAnchorName } = shown ?? {};
  useEffect(() => {
    const entry = anchorRef?.current;
    if (!entry) return;
    const hintName = entry.style.getPropertyValue("anchor-name");
    if (ownAnchorName && hintName) entry.style.setProperty("anchor-name", `${ownAnchorName}, ${hintName}`);
    return () => {
      if (ownAnchorName) entry.style.setProperty("anchor-name", ownAnchorName);
      else entry.style.removeProperty("anchor-name");
    };
  }, [anchorRef, ownAnchorName]);

  useEscapeToDismiss({ ref: sidebarRef, active: shown !== null && !shown.leaving, onEscape: hide });

  if (!shown) return null;
  return (
    <TooltipPopup
      key={shown.key}
      open={!shown.leaving}
      decorative
      anchorRef={shown.anchorRef}
      placement="end"
      onDismiss={hide}
      onGone={() => setShown((now) => (now?.key === shown.key && now.leaving ? null : now))}
    >
      {shown.text}
    </TooltipPopup>
  );
}
