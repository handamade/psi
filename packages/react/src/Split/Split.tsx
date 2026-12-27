import { Children, isValidElement, useEffect, useLayoutEffect, useId, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement, ReactNode, Ref } from "react";
import { useWords } from "../PsiProvider/words.js";
import styles from "./split.module.css";
import { SplitPane, type SplitPaneProps } from "./SplitPane.js";
import { SplitPaneContext } from "./SplitContext.js";
import { cleanMin, collapseTarget, collapsedPane, resolveSize, restoreSize, sizeRange, stepSize, type SplitLimits } from "./splitSize.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import { useMergedRef } from "../internal/useMergedRef.js";

export interface SplitProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** `"horizontal"` puts the panes side by side, `"vertical"` one above the
   * other (D171). No default: neither reads as obvious. */
  orientation: "horizontal" | "vertical";
  /** Names the handle, such as "Resize orders and detail". Or pass
   * `aria-labelledby`. */
  label?: string;
  /** Names the split as a whole, for a screen reader (D207): the root becomes a
   * `group`. Worth it where a page has several; the panes have names already. */
  groupLabel?: string;
  /** Names the handle by another element's id. */
  "aria-labelledby"?: string;
  /** The first pane's share in whole percent. Controlled: pair with
   * `onSizeChange`. A value outside the panes' limits is clamped when drawn. */
  size?: number;
  /** The first pane's share when uncontrolled. @default 50 */
  defaultSize?: number;
  /** Called on every change, each step of a drag included. Psi keeps nothing:
   * store the size yourself to keep it between visits. */
  onSizeChange?: (size: number) => void;
  /** What a screen reader hears as the handle's value, for another language or
   * to name the pane that is collapsed (D192). `collapsed` is that pane, or
   * null. `words.Split.valueText` on `PsiProvider` sets it for a whole app.
   * @default "55%", or "Collapsed" */
  valueText?: (size: number, collapsed: "first" | "second" | null) => string;
  /** Exactly two `SplitPane`s. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** On the page's root while a split is dragged: the split's orientation. */
const DRAGGING = "data-psi-split-dragging";

/** A size that is a finite number, else absent. */
const finite = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Two panes and a handle between them that resizes them (D171), on the ARIA
 * window-splitter pattern. Nest a `Split` in a `SplitPane` for a third pane.
 * The size is the first pane's whole percent. Arrows move the handle by 2, by
 * 10 with Shift, following the screen in a right-to-left page; Home and End go
 * to the limits; Enter collapses a `collapsible` pane (the first when both are)
 * and restores the one that is collapsed to the last size it was open at. The
 * split fills its container's block size, so a vertical split needs a
 * container with a definite block size. A `size` below half a collapsible
 * pane's minimum collapses that pane, as a drag to that point would. Inside
 * `AppShell`, each leaf pane (a `SplitPane` that holds no `Split`) is an F6
 * stop, named or not.
 *
 * There is no `maxSize`: a pane's upper bound is 100 minus the other pane's
 * `minSize`. So give a frame pane (one that holds a `Split`) a `minSize` too:
 * at the default 10, the outer handle can squeeze the nested split to a tenth.
 *
 * Dragging has a keyboard alternative but no single-pointer one built in
 * (WCAG 2.5.7 Dragging Movements). An app that needs one adds a control that
 * sets `size`, such as a button that collapses a pane.
 *
 * Changed in 0.47.0: after a drag that collapses a pane, Enter restores the size
 * from before the drag, not one the drag passed. With the second of two
 * `collapsible` panes collapsed, Enter restores it; it collapsed the first. A
 * drag ends at a pointer move with no button down, so a test that drags with
 * events of its own sets `buttons: 1` on them. */
export function Split({
  orientation,
  label,
  groupLabel,
  "aria-labelledby": labelledBy,
  size: sizeProp,
  defaultSize: defaultSizeProp,
  onSizeChange,
  valueText,
  children,
  className,
  style,
  ref,
  ...rest
}: SplitProps) {
  const words = useWords("Split");
  const size = finite(sizeProp);
  const defaultSize = finite(defaultSizeProp) ?? 50;
  const panes = Children.toArray(children).filter(isValidElement) as ReactElement<SplitPaneProps>[];
  const [first, second] = panes;
  const limits: SplitLimits = {
    firstMin: cleanMin(first?.props.minSize),
    secondMin: cleanMin(second?.props.minSize),
    firstCollapsible: first?.props.collapsible ?? false,
    secondCollapsible: second?.props.collapsible ?? false,
  };
  const [inner, setInner] = useState(() => resolveSize(defaultSize, limits));
  const value = resolveSize(size ?? inner, limits);
  const [lo, hi] = sizeRange(limits);
  const collapsed = collapsedPane(value, limits);
  const horizontal = orientation === "horizontal";
  const autoId = useId();
  const firstId = first?.props.id ?? `${autoId}-first`;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  // The last size at which neither pane was collapsed, by any path (key, drag
  // or the app's own `size`): what Enter restores. A drag counts once, when it
  // has ended (D192): on its way to a collapse it passes the pane's minimum.
  const lastOpen = useRef<number | null>(null);
  useEffect(() => {
    if (!collapsed && !dragging) lastOpen.current = value;
  }, [value, collapsed, dragging]);

  // The pointer leaves the split before long, so the page's root says what is
  // dragged too: the cursor outside comes from that. A layout effect, so that a
  // split that goes away in the middle of a drag takes the mark with it at once.
  useLayoutEffect(() => {
    const root = rootRef.current?.ownerDocument.documentElement;
    if (!dragging || !root) return;
    root.setAttribute(DRAGGING, orientation);
    return () => root.removeAttribute(DRAGGING);
  }, [dragging, orientation]);

  const twoPanes = panes.length === 2 && panes.every((p) => p.type === SplitPane);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (!twoPanes) console.warn("Psi Split: a Split holds exactly two SplitPanes. Nest a Split in a SplitPane for a third.");
    if (label == null && labelledBy == null) console.warn("Psi Split: name the handle with label or aria-labelledby.");
  }, [twoPanes, label, labelledBy]);

  // Focus inside a pane when it collapses, by key, drag or the app's own
  // `size`, moves to the handle. This runs before the browser's own focus
  // fix-up for the newly hidden pane, so the pane still holds focus here; focus
  // that was already elsewhere (or nowhere) is left alone.
  useLayoutEffect(() => {
    if (!collapsed) return;
    const pane = rootRef.current?.children[collapsed === "first" ? 0 : 2];
    if (!pane) return;
    if (pane.contains(pane.ownerDocument.activeElement)) handleRef.current?.focus();
  }, [collapsed]);

  const change = (next: number) => {
    if (size === undefined) setInner(next);
    onSizeChange?.(next);
  };
  const changeRef = useLatestRef(change);
  const commit = (next: number) => {
    if (next !== value) change(next);
  };

  const isRtl = () => horizontal && rootRef.current != null && getComputedStyle(rootRef.current).direction === "rtl";

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Chords belong to the browser, the OS or the app; Shift is the big step.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = e.shiftKey ? 10 : 2;
    let delta = 0;
    if (horizontal && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      delta = (e.key === "ArrowRight") !== isRtl() ? step : -step;
    } else if (!horizontal && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      delta = e.key === "ArrowDown" ? step : -step;
    }
    if (delta !== 0) commit(stepSize(value, delta, limits));
    else if (e.key === "Home") commit(lo);
    else if (e.key === "End") commit(hi);
    else if (e.key === "Enter") {
      const target = collapsed ?? collapseTarget(limits);
      if (!target) return;
      commit(collapsed ? restoreSize(lastOpen.current, collapsed, limits) : target === "first" ? 0 : 100);
    } else return;
    e.preventDefault();
  };

  const running = useRef<{ pointerId: number; stop: () => void } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // One pointer drags at a time. The same one pressed again has lost its release.
    if (running.current && running.current.pointerId !== e.pointerId) return;
    running.current?.stop();
    e.preventDefault();
    const handle = e.currentTarget;
    const { pointerId } = e;
    handle.focus();
    handle.setPointerCapture?.(e.pointerId);
    const rect = rootRef.current!.getBoundingClientRect();
    const rtl = isRtl();
    const at = (ev: PointerEvent) =>
      horizontal
        ? ((rtl ? rect.right - ev.clientX : ev.clientX - rect.left) / rect.width) * 100
        : ((ev.clientY - rect.top) / rect.height) * 100;
    // Compared with what was sent, not with what is drawn: an app may ignore it.
    let sent = value;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      // The release went elsewhere: to a dialog of the system, or a lost window.
      if ((ev.buttons & 1) === 0) return stop();
      const next = resolveSize(at(ev), limits);
      if (next === sent) return;
      sent = next;
      changeRef.current(next);
    };
    const ends = ["pointerup", "pointercancel", "lostpointercapture"] as const;
    const stop = () => {
      handle.removeEventListener("pointermove", move);
      for (const type of ends) handle.removeEventListener(type, end);
      running.current = null;
      setDragging(false);
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) stop();
    };
    running.current = { pointerId, stop };
    handle.addEventListener("pointermove", move);
    for (const type of ends) handle.addEventListener(type, end);
    setDragging(true);
  };

  // The app's word for a collapsed pane alone is older than valueText and keeps
  // its place before the provider's.
  const text =
    valueText?.(value, collapsed) ??
    (collapsed ? words.collapsedText : undefined) ??
    words.valueText?.(value, collapsed) ??
    (collapsed ? "Collapsed" : `${value}%`);

  const setRef = useMergedRef(rootRef, ref);

  return (
    <div
      {...(groupLabel != null && { role: "group", "aria-label": groupLabel })}
      {...rest}
      ref={setRef}
      data-psi-split=""
      data-orientation={orientation}
      data-dragging={dragging || undefined}
      className={[styles.split, className].filter(Boolean).join(" ")}
      style={{ ...style, "--_split-size": value / 100 } as CSSProperties}
    >
      <SplitPaneContext.Provider value={{ id: firstId, collapsed: collapsed === "first" }}>{first}</SplitPaneContext.Provider>
      <div
        ref={handleRef}
        role="separator"
        tabIndex={0}
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-controls={firstId}
        aria-orientation={horizontal ? "vertical" : "horizontal"}
        aria-valuenow={value}
        aria-valuemin={lo}
        aria-valuemax={hi}
        aria-valuetext={text}
        className={styles.handle}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        // For an engine that sends this one after a prevented pointerdown too:
        // its default is to select the text the drag passes.
        onMouseDown={(e) => e.preventDefault()}
      />
      <SplitPaneContext.Provider value={{ id: undefined, collapsed: collapsed === "second" }}>{second}</SplitPaneContext.Provider>
    </div>
  );
}
