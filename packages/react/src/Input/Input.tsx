import { useContext } from "react";
import type { InputHTMLAttributes, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import styles from "./input.module.css";

type Size = 24 | 32 | 40 | 48;

/** Input types Psi's Input supports. Deliberately narrower than the native
 * `HTMLInputTypeAttribute`: checkbox/radio/file/submit are separate controls
 * (Checkbox, Switch, FileInput, Button), not variants of a text field (D60). */
export type InputType =
  | "text"
  | "search"
  | "email"
  | "tel"
  | "url"
  | "password"
  | "number"
  | "date";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Input type. @default "text" */
  type?: InputType;
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: Size;
  /** Show error styling and set `aria-invalid`. Inside a Field, the Field's
   * error does both. Changed in 0.46.0: it was styling only; to keep the border
   * without the state, pass `aria-invalid={false}`. @default false */
  error?: boolean;
  /** Forwarded ref to the underlying `<input>` element. */
  ref?: Ref<HTMLInputElement>;
}

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

/** Single-line text input with pixel-true heights (24–48) and an error state.
 * Inside a Field, id/aria-describedby/aria-invalid/required are wired
 * automatically (D49), and the Field's win over the caller's (D135): set a
 * known id with the Field's `htmlFor`. The element carries `data-psi-input`, a
 * stable hook for a test or a style of your own (D181). */
export function Input({ size, error = false, type = "text", className, ref, ...rest }: InputProps) {
  const field = useContext(FieldContext);
  const wiring = useFieldWiring("Input", rest, { error });
  const invalid = error || (field?.invalid ?? false);

  const cls = [styles.input, size === undefined ? styles.sizeDefault : sizeClass[size], invalid && styles.error, className]
    .filter(Boolean)
    .join(" ");

  return (
    <input
      ref={ref}
      className={cls}
      type={type}
      {...rest}
      {...wiring}
      data-psi-input=""
    />
  );
}
