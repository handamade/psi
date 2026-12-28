import { useContext, useId, useRef } from "react";
import type { InputHTMLAttributes, PointerEvent, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useRedrawOnReset } from "../internal/useRedrawOnReset.js";
import styles from "./switch.module.css";

export interface SwitchProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role" | "placeholder"> {
  /** Label text. */
  children?: ReactNode;
  /** A line under the label, such as what turning it on does (D211). It is the
   * switch's description, not part of its name, and pressing it toggles the
   * switch. */
  description?: ReactNode;
  /** Forwarded ref to the underlying `<input type="checkbox" role="switch">` element. */
  ref?: Ref<HTMLInputElement>;
}

const LEAN = "data-psi-switch-lean";

/** D240: under the pointer the thumb leans toward where it goes, for as long as the
 * switch is in the state the pointer found it in. The stylesheet compares the two, so one
 * that changes lands round, whatever changed it. No state here, so no render. */
function startLean(event: PointerEvent<HTMLLabelElement>): void {
  // A finger has no hover: it presses at once.
  if (event.pointerType === "touch") return;
  // Content that is swapped under a pointer that stays makes it arrive once more.
  if (event.currentTarget.hasAttribute(LEAN)) return;
  const input = event.currentTarget.querySelector("input");
  if (input) event.currentTarget.setAttribute(LEAN, input.checked ? "on" : "off");
}

/** Changed by hand under the pointer: round until the pointer leaves and is back. */
function spendLean({ currentTarget }: { currentTarget: HTMLLabelElement }): void {
  if (currentTarget.hasAttribute(LEAN)) currentTarget.setAttribute(LEAN, "done");
}

/** At the release and not only at the change: Firefox can draw between the two, and the
 * thumb would start back to its lean. A press on a link in the label changes nothing. */
function release(event: PointerEvent<HTMLLabelElement>): void {
  if (!(event.target as Element).closest("a")) spendLean(event);
}

const endLean = ({ currentTarget }: PointerEvent<HTMLLabelElement>): void => currentTarget.removeAttribute(LEAN);

/** On/off toggle (`role="switch"`) with a built-in label; for settings that
 * take effect immediately. It reads a Field as Checkbox does (D135): in a
 * Field the Field's id, message, aria-invalid and required, winning over the
 * caller's; in a group Field aria-invalid only. Marked aria-invalid, by a
 * Field or by you, it takes an outline in the error colour, on or off (D191).
 *
 * Changed in 0.51.0: the thumb travels with `translate` and lands on a spring, and
 * stretches a little toward where it goes while it is held (D229), and half as much under
 * a mouse (D240). At rest it looks the same. CSS of your own that places the thumb with
 * `inset-inline-start` no longer moves it. `--psi-press-give: 0px` turns both off, and
 * `motion-settle-ease` in a theme changes the spring.
 *
 * Changed in 0.50.0: with no visible label it answers to a press in 36 by 24px, 2px
 * above and below its track, not in 36 by 20. It looks the same and takes the same
 * room. A form's reset leaves one with `checked` as your app has it; the browser
 * put it back and your app was not told.
 *
 * Changed in 0.47.0: while on, the thumb is `--psi-switch-thumb-fg-checked`,
 * the colour that reads on the accent. A theme that sets
 * `--psi-switch-thumb-bg` now changes the thumb only while the Switch is off. The label
 * is an inline grid, no longer an inline flex row, and the track is beside the first line of a label
 * that wraps. A `className` that sets `display: flex` on the label also needs
 * `align-items: center`, and `flex-direction` alone does nothing. */
export function Switch({
  children,
  description,
  className,
  disabled,
  ref,
  ...rest
}: SwitchProps) {
  const described = description != null && description !== false && description !== "";
  const uid = useId();
  const textId = `${uid}-text`;
  const descriptionId = `${uid}-description`;
  const wiring = useFieldWiring("Switch", rest, { choice: true, describedBy: described ? descriptionId : undefined });
  // As on Checkbox: the description is inside the <label>, so that a press on it
  // counts, and must not join the name. The Field's label comes first.
  const field = useContext(FieldContext);
  const named = described && children && rest["aria-label"] === undefined && rest["aria-labelledby"] === undefined;
  const name = named
    ? { "aria-labelledby": [field?.group ? undefined : field?.labelId, textId].filter(Boolean).join(" ") }
    : undefined;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRef = useMergedRef(inputRef, ref);
  useRedrawOnReset(inputRef);

  const cls = [styles.label, disabled && styles.disabled, !children && !described && styles.bare, className]
    .filter(Boolean)
    .join(" ");

  return (
    <label className={cls} onPointerEnter={startLean} onPointerLeave={endLean} onPointerUp={release} onChange={spendLean}>
      <input
        ref={setRef}
        type="checkbox"
        role="switch"
        className={`psi-sr-only ${styles.input}`}
        disabled={disabled}
        {...rest}
        {...wiring}
        {...name}
      />
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
      {children && <span id={named ? textId : undefined} className={styles.text}>{children}</span>}
      {described && <span id={descriptionId} className={styles.description}>{description}</span>}
    </label>
  );
}
