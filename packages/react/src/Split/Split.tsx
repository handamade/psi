import { Children, isValidElement, useEffect, useLayoutEffect, useId, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement, ReactNode, Ref } from "react";
import { useWords } from "../PsiProvider/words.js";
import styles from "./split.module.css";
import { SplitPane, type SplitPaneProps } from "./SplitPane.js";
import { SplitPaneContext } from "./SplitContext.js";
import { collapseTarget, collapsedPane, resolveSize, restoreSize, sizeRange, stepSize, type SplitLimits } from "./splitSize.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";

export interface SplitProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** `"horizontal"` puts the panes side by side, `"vertical"` one above the
   * other (D171). No default: neither reads as obvious. */
  orientation: "horizontal" | "vertical";
  /** Names the handle, such as "Resize orders and detail". Or pass
   * `aria-labelledby`. */
  label?: string;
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
  /** Exactly two `SplitPane`s. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** A minimum share as the handle can use it: whole percent, 0–50, default 10. */
const cleanMin = (v: number | undefined) => (v == null || Number.isNaN(v) ? 10 : Math.min(50, Math.max(0, Math.round(v))));
/** A size that is a finite number, else absent. */
const finite = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Two panes and a handle between them that resizes them (D171), on the ARIA
 * window-splitter pattern. Nest a `Split` in a `SplitPane` for a third pane.
 * The size is the first pane's whole percent. Arrows move the handle by 2, by
 * 10 with Shift, following the screen in a right-to-left page; Home and End go
 * to the limits; Enter collapses a `collapsible` pane and restores it. The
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
 * sets `size`, such as a button that collapses a pane. */
export function Split({
  orientation,
  label,
  "aria-labelledby": labelledBy,
  size: sizeProp,
  defaultSize: defaultSizeProp,
  onSizeChange,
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
  // The last size at which neither pane was collapsed, by any path (key, drag
  // or the app's own `size`): what Enter restores.
  const lastOpen = useRef<number | null>(null);
  useEffect(() => {
    if (!collapsed) lastOpen.current = value;
  }, [value, collapsed]);
  const [dragging, setDragging] = useState(false);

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

  const commit = (next: number) => {
    if (next === value) return;
    if (size === undefined) setInner(next);
    onSizeChange?.(next);
  };
  const commitRef = useLatestRef(commit);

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
      const target = collapseTarget(limits);
      if (!target) return;
      const shut = target === "first" ? 0 : 100;
      commit(value === shut ? restoreSize(lastOpen.current, target, limits) : shut);
    } else return;
    e.preventDefault();
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.focus();
    handle.setPointerCapture?.(e.pointerId);
    const rect = rootRef.current!.getBoundingClientRect();
    const rtl = isRtl();
    const at = (ev: PointerEvent) =>
      horizontal
        ? ((rtl ? rect.right - ev.clientX : ev.clientX - rect.left) / rect.width) * 100
        : ((ev.clientY - rect.top) / rect.height) * 100;
    const move = (ev: PointerEvent) => commitRef.current(resolveSize(at(ev), limits));
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      setDragging(false);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    setDragging(true);
  };

  const setRef = (node: HTMLDivElement | null) => {
    rootRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  return (
    <div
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
        aria-valuetext={collapsed ? (words.collapsedText ?? "Collapsed") : `${value}%`}
        className={styles.handle}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
      />
      <SplitPaneContext.Provider value={{ id: undefined, collapsed: collapsed === "second" }}>{second}</SplitPaneContext.Provider>
    </div>
  );
}
