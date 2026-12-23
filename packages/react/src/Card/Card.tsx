import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./card.module.css";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Body content, beside or below the media slot. */
  children?: ReactNode;
  /** stacked = media above body; featured = media beside body (~1.6fr/1fr)
   * from 640px of the card's own width, and above it when the card is narrower.
   * Changed in 0.47.0: it was the window's width, 960px. A featured card in a
   * parent that fits its content is 640px wide, or the room there is; give it a
   * width of your own for another. @default "stacked" */
  variant?: "stacked" | "featured";
  /** Media slot rendered edge-to-edge (img, AspectRatio, …). */
  media?: ReactNode;
  /** The line around the card. `dashed` marks something planned, missing or
   * empty, in a stronger colour than the hairline so that the dashes show
   * (D193). It is not said to a screen reader: put the state in words too, in a
   * `Tag` for one. @default "solid" */
  edge?: "solid" | "dashed";
  /** Lift the card when the pointer is over it, or the keyboard on the link or button in it, or on the link around it: translateY(-6px) over the `emphasis` motion preset, --psi-motion-emphasis-duration (350ms) and -ease (D141). The card itself is not clickable.
   * Changed in 0.47.0: a card with no link in it or around it, and no button that is not `disabled`, no longer lifts, even with an `onClick` of its own. @default false */
  hoverLift?: boolean;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** Content container with an optional edge-to-edge media slot; `stacked`
 * (media above body) or `featured` (media beside body) layout. For cards of one
 * width, put them in a `Grid`. */
export function Card({
  variant = "stacked",
  media,
  edge = "solid",
  hoverLift = false,
  className,
  children,
  ref,
  ...rest
}: CardProps) {
  const cls = [
    styles.card,
    variant === "featured" ? styles.featured : styles.stacked,
    edge === "dashed" ? styles.dashed : undefined,
    hoverLift ? styles.hoverLift : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const parts = (
    <>
      {media != null && <div className={styles.media}>{media}</div>}
      <div className={styles.body}>{children}</div>
    </>
  );

  return (
    <div ref={ref} className={cls} {...rest}>
      {/* A container query cannot style the element it measures. */}
      {variant === "featured" ? <div className={styles.layout}>{parts}</div> : parts}
    </div>
  );
}
