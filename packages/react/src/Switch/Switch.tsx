import { useContext, useId } from "react";
import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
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

/** On/off toggle (`role="switch"`) with a built-in label; for settings that
 * take effect immediately. It reads a Field as Checkbox does (D135): in a
 * Field the Field's id, message, aria-invalid and required, winning over the
 * caller's; in a group Field aria-invalid only. Marked aria-invalid, by a
 * Field or by you, it takes an outline in the error colour, on or off (D191).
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
  const cls = [styles.label, disabled && styles.disabled, className]
    .filter(Boolean)
    .join(" ");

  return (
    <label className={cls}>
      <input
        ref={ref}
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
