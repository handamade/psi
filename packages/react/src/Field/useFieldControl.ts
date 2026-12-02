import { useContext } from "react";
import { FieldContext } from "./Field.js";

/** Options for `useFieldControl`. */
export interface UseFieldControlOptions {
  /** The control is a native `input`, `select` or `textarea` (D155): leave out
   * `aria-labelledby` and `aria-required`. @default false */
  native?: boolean;
}

/** What a control spreads onto its focusable element to join a Field (D84).
 * Each key is present only when the Field supplies it: the flags are `true`
 * or absent, never `false`. */
export interface FieldControlProps {
  /** The id the Field's label points at. */
  id?: string;
  /** The Field's label. A `<label for>` names only a labelable element (input,
   * select, textarea, button), and a custom control is usually a div, so the
   * label is handed over by reference as well. Left out with `native`. */
  "aria-labelledby"?: string;
  /** The Field's message line — its description, or its error when set. */
  "aria-describedby"?: string;
  /** Present while the Field carries an error. */
  "aria-invalid"?: true;
  /** Present while the Field is required. Left out with `native`, where
   * `required` says it. */
  "aria-required"?: true;
  /** Present while the Field is required, for a native form control. */
  required?: true;
}

/** The wiring a Field gives its control, as props, for a control Psi did not
 * write (D84) — a combo box or date-time picker built on another library, say.
 * Spread the result onto the element that takes focus:
 *
 *     const field = useFieldControl();
 *     <div role="combobox" {...field} />
 *
 * Inside a Field it returns the `id` the label points at, `aria-labelledby`
 * for the label itself (a `<label for>` names only a labelable element, and a
 * div is not one), `aria-describedby` for the message line, and
 * `aria-invalid`, `aria-required` and `required` when the Field sets them —
 * the wiring Input and Select do for themselves, plus the name they get from
 * `<label for>` for free.
 * Outside a Field it returns an empty object, so a control can be used with
 * or without one.
 *
 * The element must carry a role that admits `aria-required` (combobox,
 * textbox, listbox, spinbutton, …). A button does not admit it.
 *
 * For a native `input`, `select` or `textarea`, pass `native: true` (D155).
 * The result then holds `id`, `aria-describedby`, `aria-invalid` and
 * `required`. The Field's `<label for>` names a native control, and a
 * `<label>` of its own, such as a file input's trigger, joins that name;
 * `aria-labelledby` would replace it:
 *
 *     const field = useFieldControl({ native: true });
 *     <label className="psi-control">
 *       <input type="file" className="psi-sr-only psi-control-input" {...field} />
 *       Choose a file
 *     </label>
 *
 * Spread the result after your own props, so the Field's values win. If the
 * control also has its own `aria-describedby`, join the two ids with a space.
 * The hook gives wiring; the `.psi-control` utility class draws Psi's border,
 * hover, error, focus and disabled looks from the same attributes. */
export function useFieldControl(options: UseFieldControlOptions = {}): FieldControlProps {
  const { native = false } = options;
  const field = useContext(FieldContext);
  if (!field) return {};
  return {
    id: field.id,
    ...(field.labelId && !native ? { "aria-labelledby": field.labelId } : {}),
    ...(field.describedBy ? { "aria-describedby": field.describedBy } : {}),
    ...(field.invalid ? { "aria-invalid": true as const } : {}),
    ...(field.required && !native ? { "aria-required": true as const } : {}),
    ...(field.required ? { required: true as const } : {}),
  };
}
