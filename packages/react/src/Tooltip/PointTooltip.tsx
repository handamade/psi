import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import { useEscapeToDismiss } from "../internal/popup/useEscapeToDismiss.js";
import { useMergedRef } from "../internal/useMergedRef.js";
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
   * mounted, so mounting it with `announce` already set is not spoken. Under a
   * `PsiProvider` the provider speaks it. */
  announce?: string;
  /** False: no live region, and `announce` is not spoken, for an app with an
   * announcer of its own (D180). It is what `announce={false}` is on the other
   * components; here that name holds the text. It wins over a `PsiProvider`.
   * @default true, or what the PsiProvider says */
  liveRegion?: boolean;
  /** Called with each new `announce` text, as a live region would speak it: not
   * the one it is mounted with, and never for an empty one (D180). Pair it with
   * `liveRegion={false}`, or each line is said twice. */
  onAnnounce?: (message: string) => void;
  /** Called when Escape is pressed while `open` (WCAG 1.4.13). A tooltip that
   * hover opens must pass it. Set `open` to false in it: a `Dialog` around
   * the plot closes on the next Escape, not on this one. Changed in 0.47.0: the
   * key arrives at your other handlers with its default prevented; a handler of
   * yours that closes something on Escape should skip a prevented one. */
  onDismiss?: () => void;
  /** On the bubble. */
  className?: string;
  /** Forwarded ref to the bubble, which is there only while `open` (D208). */
  ref?: Ref<HTMLDivElement>;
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
  liveRegion,
  onAnnounce,
  onDismiss,
  className,
  ref,
}: PointTooltipProps) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const setRef = useMergedRef(bubbleRef, ref);
  const [left, setLeft] = useState(x);

  const measure = () => {
    const bubble = bubbleRef.current;
    const container = bubble?.offsetParent as HTMLElement | null | undefined;
    if (!bubble || !container || !container.clientWidth) {
      setLeft(x);
      return;
    }
    setLeft(pointTooltipCentre(x, bubble.offsetWidth, container.clientWidth));
  };

  // Measured before the browser paints, so the bubble never shows unclamped.
  // No dependency list: the content's width can change on any render, and an
  // unchanged result sets the same state, which React skips.
  useLayoutEffect(() => {
    if (open) measure();
  });

  // D186: and when the plot or the bubble changes size with no render here.
  const measureRef = useLatestRef(measure);
  useEffect(() => {
    const bubble = bubbleRef.current;
    if (!open || !bubble || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureRef.current());
    observer.observe(bubble);
    if (bubble.offsetParent) observer.observe(bubble.offsetParent);
    return () => observer.disconnect();
  }, [open, measureRef]);

  useEscapeToDismiss({
    ref: bubbleRef,
    active: open && onDismiss !== undefined,
    onEscape: () => onDismiss?.(),
  });

  const voice = useVoice(liveRegion);
  const last = useRef(announce);
  useEffect(() => {
    if (last.current === announce) return;
    last.current = announce;
    voice.say(announce);
    if (announce) onAnnounce?.(announce);
    // The text is the trigger; a callback may be new on every render.
  }, [announce]);

  return (
    <>
      {open && (
        <div
          ref={setRef}
          aria-hidden="true"
          data-placement={placement}
          className={[styles.bubble, styles.point, placement === "bottom" && styles.pointBottom, className]
            .filter(Boolean)
            .join(" ")}
          style={{ left, top: y }}
        >
          {children}
        </div>
      )}
      {/* Mounted while closed too, so the first announcement is spoken. */}
      {voice.ownRegion && (
        <div className="psi-sr-only" aria-live="polite" aria-atomic="true">
          {announce}
        </div>
      )}
    </>
  );
}
