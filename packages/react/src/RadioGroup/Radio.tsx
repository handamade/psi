import { useContext, useId } from "react";
import type { ReactNode, Ref } from "react";
import { RadioGroupContext } from "./RadioGroup.js";
import styles from "./radio-group.module.css";

export interface RadioProps {
  /** The value this radio selects. */
  value: string;
  /** Label text. */
  children?: ReactNode;
  /** A line under the label, such as what the option includes (D199). It is the
   * radio's description, not part of its name, and pressing it chooses the
   * option. */
  description?: ReactNode;
  /** The name of a radio with no visible label, such as one in a table's row.
   * Changed in 0.49.0: it was dropped, and the radio had no name. */
  "aria-label"?: string;
  /** The `id` of the text that names it. Changed in 0.49.0: it was dropped. */
  "aria-labelledby"?: string;
  /** Disables this radio; a disabled RadioGroup disables all of them. */
  disabled?: boolean;
  className?: string;
  /** Forwarded ref to the underlying `<input type="radio">` element. */
  ref?: Ref<HTMLInputElement>;
}

/** One choice in a RadioGroup (D104): a native radio with a built-in label,
 * drawn like Checkbox on a circle. Takes its name, checked state, required
 * and aria-invalid from the group.
 *
 * Changed in 0.49.0: with no visible label the circle answers to a press in 24 by
 * 24px, 4px above and below it and 8px before it, not in 16 by 16. It looks the
 * same and takes the same room.
 *
 * Changed in 0.47.0: the label is an inline grid, no longer an inline flex row, and the circle is
 * beside the first line of a label that wraps. A `className` that sets
 * `display: flex` on the label also needs `align-items: center`, and
 * `flex-direction` alone does nothing. */
export function Radio({
  value,
  children,
  description,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  disabled,
  className,
  ref,
}: RadioProps) {
  const group = useContext(RadioGroupContext);
  const isDisabled = disabled || group?.disabled || false;
  const described = description != null && description !== false && description !== "";
  const uid = useId();
  const textId = `${uid}-text`;
  const descriptionId = `${uid}-description`;
  // The description is inside the <label>, so that a press on it counts, and
  // must not join the name.
  const named = described && children;
  const cls = [styles.label, isDisabled && styles.disabled, !children && !described && styles.bare, className]
    .filter(Boolean)
    .join(" ");

  return (
    <label className={cls}>
      <input
        ref={ref}
        type="radio"
        className={`psi-sr-only ${styles.input}`}
        name={group?.name}
        value={value}
        checked={group ? group.value === value : undefined}
        onChange={() => group?.select(value)}
        disabled={isDisabled}
        required={group?.required || undefined}
        aria-invalid={group?.invalid || undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy ?? (named && ariaLabel === undefined ? textId : undefined)}
        aria-describedby={described ? descriptionId : undefined}
      />
      <span className={styles.circle} aria-hidden="true" />
      {children && <span id={named ? textId : undefined} className={styles.text}>{children}</span>}
      {described && <span id={descriptionId} className={styles.description}>{description}</span>}
    </label>
  );
}
