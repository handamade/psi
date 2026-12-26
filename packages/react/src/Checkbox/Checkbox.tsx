import { useContext, useId, useLayoutEffect, useRef } from "react";
import type { ChangeEvent, InputHTMLAttributes, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useRedrawOnReset } from "../internal/useRedrawOnReset.js";
import { CheckboxGroupContext } from "./CheckboxGroupContext.js";
import styles from "./checkbox.module.css";

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "placeholder"> {
  /** Label text. */
  children?: ReactNode;
  /** A line under the label, such as what ticking it does (D199). It is the
   * box's description, not part of its name, and pressing it ticks the box. */
  description?: ReactNode;
  /** What a form submits for a ticked box. In a `CheckboxGroup` it makes the box
   * an option: the group then sets `checked`, and `name` and `disabled` when it
   * has them. */
  value?: InputHTMLAttributes<HTMLInputElement>["value"];
  /**
   * Accessible name when there is no visible label — a table's row-selection
   * checkbox, say. Optional, unlike IconButton's required form (D60): a
   * labelled checkbox is still the common case.
   */
  "aria-label"?: string;
  /** The mixed state, e.g. a "select all" over a partial selection (D103).
   * Sets the input's DOM property, which the platform exposes as
   * aria-checked="mixed", and draws a dash. Re-applied on every render,
   * because a click clears the property before the consumer re-renders.
   * When absent, the property is left alone, so a state set through the ref
   * survives. */
  indeterminate?: boolean;
  /** Forwarded ref to the underlying `<input type="checkbox">` element. */
  ref?: Ref<HTMLInputElement>;
}

/** Native checkbox with a built-in label; for independent binary choices.
 * In a Field it takes the Field's id, message, aria-invalid and required, and
 * the Field's win over the caller's (D135); it is named by the Field's label
 * and its own. In a group Field it takes aria-invalid only (D108). An
 * unchecked box marked aria-invalid outlines in the error colour (D108).
 * For a list of them with one value, use CheckboxGroup.
 *
 * Changed in 0.50.0: a form's reset leaves a box with `checked` as your app has it.
 * The browser put it back and your app was not told.
 *
 * Changed in 0.48.0: with no visible label the box answers to a press in 24 by
 * 24px, 3px above and below it and 6px before it, not in 18 by 18. It looks the same and takes the same room.
 *
 * Changed in 0.46.0: the box is 18px also in an app that sets `box-sizing: border-box` on every element. It was 16px there.
 *
 * Changed in 0.47.0: the label is an inline grid, no longer an inline flex row, and the box is
 * beside the first line of a label that wraps. A `className` that sets
 * `display: flex` on the label also needs `align-items: center`, and
 * `flex-direction` alone does nothing. */
export function Checkbox({
  children,
  description,
  className,
  disabled: ownDisabled,
  indeterminate,
  ref,
  ...rest
}: CheckboxProps) {
  // D135: in a Field that is not a group, the box is the Field's control and
  // takes its id (so the Field's <label for> names it beside the box's own
  // label), its message, aria-invalid and required. In a group Field (D108)
  // every box is aria-invalid while the group is, as every Radio is (D104),
  // and not `required`: on a checkbox that means this box must be ticked. The
  // Field's values win over the caller's.
  const described = description != null && description !== false && description !== "";
  const uid = useId();
  const textId = `${uid}-text`;
  const descriptionId = `${uid}-description`;
  const wiring = useFieldWiring("Checkbox", rest, { choice: true, describedBy: described ? descriptionId : undefined });
  // The description is inside the <label>, so that a press on it counts, and
  // must not join the name. The Field's label comes first, as in the browser's
  // own name from two labels.
  const field = useContext(FieldContext);
  const named = described && children && rest["aria-label"] === undefined && rest["aria-labelledby"] === undefined;
  const name = named
    ? { "aria-labelledby": [field?.group ? undefined : field?.labelId, textId].filter(Boolean).join(" ") }
    : undefined;

  const group = useContext(CheckboxGroupContext);
  const disabled = ownDisabled || group?.disabled;
  const option = group && rest.value !== undefined
    ? {
        name: rest.name ?? group.name,
        checked: group.values.includes(String(rest.value)),
        defaultChecked: undefined,
        onChange: (event: ChangeEvent<HTMLInputElement>) => {
          rest.onChange?.(event);
          group.toggle(String(rest.value), event.currentTarget.checked);
        },
      }
    : undefined;

  const innerRef = useRef<HTMLInputElement | null>(null);
  const setRef = useMergedRef(innerRef, ref);
  useRedrawOnReset(innerRef);

  const join = option && !disabled ? group?.join : undefined;
  useLayoutEffect(() => (innerRef.current ? join?.(innerRef.current) : undefined), [join]);

  // No dependency list on purpose (D103): the browser clears `indeterminate`
  // on a click before the consumer re-renders, so the prop must be written
  // back on every render, not only when it changes. Only when it is passed:
  // `undefined` leaves the property to whoever set it through the ref.
  useLayoutEffect(() => {
    if (indeterminate !== undefined && innerRef.current) {
      innerRef.current.indeterminate = indeterminate;
    }
  });

  const cls = [styles.label, disabled && styles.disabled, !children && !described && styles.bare, className]
    .filter(Boolean)
    .join(" ");

  return (
    <label className={cls}>
      <input
        ref={setRef}
        type="checkbox"
        className={`psi-sr-only ${styles.input}`}
        disabled={disabled}
        {...rest}
        {...option}
        {...wiring}
        {...name}
      />
      <span className={styles.indicator} aria-hidden="true" />
      {children && <span id={named ? textId : undefined} className={styles.text}>{children}</span>}
      {described && <span id={descriptionId} className={styles.description}>{description}</span>}
    </label>
  );
}
