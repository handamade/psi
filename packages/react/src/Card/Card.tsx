import { useEffect, useMemo, useRef } from "react";
import type { HTMLAttributes, ReactNode, Ref, SyntheticEvent } from "react";
import { IconCheck } from "../icons/IconCheck.js";
import { startPress } from "../internal/press/press.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { CardContext } from "./CardContext.js";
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
  /** Lift the card when the pointer is over it, or the keyboard on the link or button in it, or on the link around it: translateY(-6px) over the `emphasis` motion preset, --psi-motion-emphasis-duration (350ms) and -ease (D141). To make the whole card pressable, put a `CardAction` in it.
   * Changed in 0.47.0: a card with no link in it or around it, and no button that is not `disabled`, no longer lifts, even with an `onClick` of its own. @default false */
  hoverLift?: boolean;
  /** Whether the card is chosen (D206), for picking one or several cards. Chosen,
   * it has an accent edge, a light tint and a check mark in the top corner. Pass
   * `false`, not nothing, for one that can be chosen and is not: the check mark's
   * room is then kept, and nothing moves. The look is not said to a screen
   * reader: a `CardAction` in the card says it, or a `Checkbox` or `Radio` of
   * your own that is ticked with it. Development builds warn when nothing in the
   * card is pressed, ticked or current. */
  selected?: boolean;
  /** Whether a chosen card has its check mark, and room is kept for it (D223).
   * `false` gives the corner back, for a small tile or a card that holds
   * something else there: the accent edge is then 3px thick instead of 2, so it
   * is still told from the others by more than its colour, and a screen reader
   * hears the same as before. Leave it out on every card of the set, or on none.
   * @default true */
  selectedMark?: boolean;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** What says that a card is chosen: in it, or around it. */
const SAYS_SELECTED = [
  '[aria-pressed="true"]',
  '[aria-current]:not([aria-current="false"])',
  '[aria-checked="true"]',
  '[aria-selected="true"]',
].join(",");

/** Whether a press on `target` is a press on the card as a whole: on its
 * CardAction, and not on another control or on a card inside this one. */
const pressesCard = (card: HTMLElement, { target }: SyntheticEvent) => {
  const action = target instanceof Element ? target.closest(`.${styles.action}`) : null;
  return action !== null && action.closest(`.${styles.card}`) === card;
};

/** Content container with an optional edge-to-edge media slot; `stacked`
 * (media above body) or `featured` (media beside body) layout. For cards of one
 * width, put them in a `Grid`. A `CardAction` around the title makes the whole
 * card one link or button; `selected` shows that it is chosen (D206).
 *
 * Changed in 0.51.0: a card with a `CardAction` gives a little while that is held, 2px a
 * side, and springs back (D229). `--psi-press-give: 0px` on it, around it or in a theme
 * turns that off. */
export function Card({
  variant = "stacked",
  media,
  edge = "solid",
  hoverLift = false,
  selected,
  selectedMark = true,
  className,
  children,
  onPointerDown,
  onKeyDown,
  ref,
  ...rest
}: CardProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(rootRef, ref);
  const context = useMemo(() => ({ selected }), [selected]);
  useEffect(() => {
    if (!selected || process.env.NODE_ENV === "production") return;
    const card = rootRef.current;
    if (!card || card.closest(SAYS_SELECTED) || card.querySelector(`${SAYS_SELECTED}, input:checked`)) return;
    console.warn(
      "Card: selected, but nothing in it says so to a screen reader. Put its title in a CardAction, " +
        "or tick a Checkbox or a Radio in it.",
    );
  }, [selected]);

  // Where the check mark would lie on the body's first line.
  const markRoom = selectedMark && selected !== undefined && (media == null || variant === "featured");
  const cls = [
    styles.card,
    variant === "featured" ? styles.featured : styles.stacked,
    edge === "dashed" ? styles.dashed : undefined,
    hoverLift ? styles.hoverLift : undefined,
    selected ? styles.selected : undefined,
    selected && !selectedMark ? styles.unmarked : undefined,
    markRoom ? styles.markRoom : undefined,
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
    <div
      ref={setRef}
      className={cls}
      {...rest}
      // Here and not on the CardAction, which may be a router's link of the app's own.
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (pressesCard(event.currentTarget, event)) startPress(event.currentTarget, event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === " " && pressesCard(event.currentTarget, event)) startPress(event.currentTarget);
      }}
    >
      <CardContext.Provider value={context}>
        {/* A container query cannot style the element it measures. */}
        {variant === "featured" ? <div className={styles.layout}>{parts}</div> : parts}
      </CardContext.Provider>
      {selected && selectedMark && (
        <span className={styles.mark} data-psi-card-mark="" aria-hidden="true">
          <IconCheck />
        </span>
      )}
    </div>
  );
}
