import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import styles from "./tooltip.module.css";

export interface PointTooltipProps {
  /** Shows the bubble. Controlled: it never opens or closes itself. */
  open: boolean;
  /** The point, in px from the left of the nearest positioned ancestor. */
  x: number;
  /** The point, in px from the top of the nearest positioned ancestor. */
  y: number;
  /** The bubble sits 8px above or below the point. It does not flip: leave
   * room above the plot, or ask for `"bottom"`. @default "top" */
  placement?: "top" | "bottom";
  /** The bubble's content. It is hidden from assistive tech: say it with
   * `announce`, and show it in the chart's table view. */
  children: ReactNode;
  /** Spoken through the tooltip's own polite live region whenever it changes.
   * Set it when the keyboard moves to a point, not on each pointer move,
   * which would flood a screen reader. Keep `PointTooltip` mounted and switch
   * `open`: a live region is spoken only when its text changes after it is
   * mounted, so mounting it with `announce` already set is not spoken. */
  announce?: string;
  /** Called when Escape is pressed while `open` (WCAG 1.4.13). A tooltip that
   * hover opens must pass it. */
  onDismiss?: () => void;
  /** On the bubble. */
  className?: string;
}

/** Where to centre a bubble `width` wide over `x`, so that it stays inside a
 * container `containerWidth` wide. A bubble wider than the container starts
 * at its left edge, where its first line is read from. */
export function pointTooltipCentre(x: number, width: number, containerWidth: number): number {
  const half = width / 2;
  if (width >= containerWidth) return half;
  return Math.min(Math.max(x, half), containerWidth - half);
}

/** A tooltip at a point (D165): a data mark or a crosshair inside a chart.
 * Not a mode of `Tooltip`, which wraps a trigger: here the owner of focus is
 * the plot, which names itself, so the bubble is `aria-hidden` and its words
 * reach a screen reader through `announce`. Draws from Tooltip's tokens.
 * Place it inside a positioned element, such as the plot. */
export function PointTooltip({
  open,
  x,
  y,
  placement = "top",
  children,
  announce,
  onDismiss,
  className,
}: PointTooltipProps) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(x);

  // Measured before the browser paints, so the bubble never shows unclamped.
  // No dependency list: the content's width can change on any render, and an
  // unchanged result sets the same state, which React skips.
  useLayoutEffect(() => {
    if (!open) return;
    const bubble = bubbleRef.current;
    const container = bubble?.offsetParent as HTMLElement | null | undefined;
    if (!bubble || !container || !container.clientWidth) {
      setLeft(x);
      return;
    }
    setLeft(pointTooltipCentre(x, bubble.offsetWidth, container.clientWidth));
  });

  // Escape dismisses while open (WCAG 1.4.13), as Tooltip does.
  useEffect(() => {
    if (!open || !onDismiss) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onDismiss]);

  return (
    <>
      {open && (
        <div
          ref={bubbleRef}
          aria-hidden="true"
          data-placement={placement}
          className={[styles.tooltip, styles.point, placement === "bottom" && styles.pointBottom, className]
            .filter(Boolean)
            .join(" ")}
          style={{ left, top: y }}
        >
          {children}
        </div>
      )}
      {/* Mounted while closed too, so the first announcement is spoken. */}
      <div className="psi-sr-only" aria-live="polite" aria-atomic="true">
        {announce}
      </div>
    </>
  );
}
