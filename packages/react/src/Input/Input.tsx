import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { InputHTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { IconClose } from "../icons/IconClose.js";
import { IconEye } from "../icons/IconEye.js";
import { IconEyeOff } from "../icons/IconEyeOff.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useWords } from "../PsiProvider/words.js";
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

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "prefix"> {
  /** Input type. `"date"` is the browser's own date field: enough when any day
   * will do, in the browser's language. To switch days off, to mark a day, or to
   * follow the app's language, use `DatePicker` (D203). @default "text" */
  type?: InputType;
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: Size;
  /** Show error styling and set `aria-invalid`. Inside a Field, the Field's
   * error does both. Changed in 0.46.0: it was styling only; to keep the border
   * without the state, pass `aria-invalid={false}`. @default false */
  error?: boolean;
  /** Before the text, inside the field: a currency, an icon (D199). Text is read
   * as part of the description, so name the field in its label. Pass null, not
   * undefined, for one that comes and goes: adding the first of these props puts
   * a box around the field, which draws the field anew. */
  prefix?: ReactNode;
  /** After the text, inside the field: a unit, a domain, a button of your own.
   * As `prefix`. For a number with a unit, use NumberInput. */
  suffix?: ReactNode;
  /** A button that empties the field, shown while there is text (D199). It works
   * as typing does: `onChange` runs, and the browser can undo it. @default false */
  clearable?: boolean;
  /** The clear button's name. @default "Clear" */
  clearLabel?: string;
  /** With `type="password"`, a button that shows the password and hides it
   * again (D199). Submitting the form hides it, but `form.submit()` in code does not: it
   * tells nobody. `requestSubmit()` does. Spelling, correction and
   * capitals are off, so the browser sends the text nowhere. @default false */
  revealable?: boolean;
  /** The reveal button's name while the password is hidden. @default "Show password" */
  showPasswordLabel?: string;
  /** Its name while the password is shown. @default "Hide password" */
  hidePasswordLabel?: string;
  /** Forwarded ref to the underlying `<input>` element. */
  ref?: Ref<HTMLInputElement>;
}

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

/** An affix the control says itself; anything else brings its own meaning. */
const isText = (affix: ReactNode): affix is string | number | bigint =>
  (typeof affix === "string" && affix !== "") || typeof affix === "number" || typeof affix === "bigint";

const shows = (affix: ReactNode) => affix !== undefined && affix !== null && affix !== "" && typeof affix !== "boolean";

/** Empty a field as typing would: the browser fires `input` and can undo it.
 * `execCommand` is the only call that does both, and a date has no text. */
function empty(input: HTMLInputElement) {
  input.focus();
  if (input.type !== "date") {
    input.select();
    if (document.execCommand?.("delete")) return;
  }
  // React ignores a value set the plain way.
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(input, "");
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const keepFocus = (event: MouseEvent) => event.preventDefault();

/** Single-line text input with pixel-true heights (24–48) and an error state.
 * Inside a Field, id/aria-describedby/aria-invalid/required are wired
 * automatically (D49), and the Field's win over the caller's (D135): set a
 * known id with the Field's `htmlFor`. The element carries `data-psi-input`, a
 * stable hook for a test or a style of your own (D181).
 *
 * With `prefix`, `suffix`, `clearable` or `revealable` a box holds the field
 * (D199): `className` and `style` go to the box, `ref` and native attributes to
 * the `<input>`. */
export function Input({ prefix, suffix, clearable, clearLabel, revealable, showPasswordLabel, hidePasswordLabel, ...props }: InputProps) {
  // Given, not true: a prop that turns on and off keeps the box, and the field.
  const boxed = prefix !== undefined || suffix !== undefined || clearable !== undefined || revealable !== undefined;
  if (!boxed) return <BareInput {...props} />;
  const box = { prefix, suffix, clearable, clearLabel, revealable, showPasswordLabel, hidePasswordLabel };
  return <BoxedInput {...props} {...box} />;
}

type BoxProps = "prefix" | "suffix" | "clearable" | "clearLabel" | "revealable" | "showPasswordLabel" | "hidePasswordLabel";

function BareInput({ size, error = false, type = "text", className, ref, ...rest }: Omit<InputProps, BoxProps>) {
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

function BoxedInput({
  size,
  error = false,
  type = "text",
  prefix,
  suffix,
  clearable = false,
  clearLabel,
  revealable = false,
  showPasswordLabel,
  hidePasswordLabel,
  className,
  style,
  placeholder,
  disabled,
  ref,
  ...rest
}: InputProps) {
  const field = useContext(FieldContext);
  const words = useWords("Input");
  const wiring = useFieldWiring("Input", rest, { error });
  const invalid = error || (field?.invalid ?? false);
  const id = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRef = useMergedRef(inputRef, ref);

  const prefixId = isText(prefix) ? `${id}-prefix` : undefined;
  const suffixId = isText(suffix) ? `${id}-suffix` : undefined;
  const describedBy = [prefixId, suffixId, wiring["aria-describedby"]].filter(Boolean).join(" ") || undefined;

  // ── Clear ──
  // The CSS sees an empty field by its placeholder. A date has none.
  const [noDate, setNoDate] = useState(true);
  const watchesDate = clearable && type === "date";
  const readDate = () => {
    if (watchesDate && inputRef.current) setNoDate(inputRef.current.value === "");
  };
  useLayoutEffect(readDate);
  useFormReset(inputRef, readDate);

  // ── Show password ──
  const canReveal = revealable && type === "password";
  const [revealed, setRevealed] = useState(false);
  const shown = canReveal && revealed;
  if (revealed && !canReveal) setRevealed(false);
  const caret = useRef<[number | null, number | null] | null>(null);

  // A browser may keep what a text field held when its form was sent, so the
  // field is a password again before anyone else hears the submit.
  useEffect(() => {
    const input = inputRef.current;
    if (!shown || !input) return;
    const root = input.getRootNode();
    const hide = (event: Event) => {
      if (event.target !== input.form) return;
      input.type = "password";
      setRevealed(false);
    };
    root.addEventListener("submit", hide, true);
    return () => root.removeEventListener("submit", hide, true);
  }, [shown]);

  // A change of type moves the caret to the start. Chromium does that when it
  // next lays the field out, so it is made to do so first.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (caret.current && input?.matches(":focus")) {
      input.getBoundingClientRect();
      input.setSelectionRange(...caret.current);
    }
    caret.current = null;
  }, [shown]);

  const toggle = () => {
    const input = inputRef.current;
    if (input) caret.current = [input.selectionStart, input.selectionEnd];
    setRevealed(!shown);
  };

  // A press on the box, an affix included, is a press on the field.
  const handleBoxMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    const input = inputRef.current;
    if (!input || event.target === input || event.button !== 0 || event.defaultPrevented) return;
    const own = (event.target as Element).closest("a[href], button, input, select, textarea, label, summary, [tabindex], [contenteditable]");
    if (own && own !== event.currentTarget && event.currentTarget.contains(own)) return;
    event.preventDefault();
    if (!input.matches(":disabled, :focus")) input.focus();
  };

  const cls = [styles.box, size === undefined ? styles.sizeDefault : sizeClass[size], invalid && styles.error, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={cls}
      style={style}
      onMouseDown={handleBoxMouseDown}
      data-psi-input-box=""
      data-empty={(watchesDate && noDate) || undefined}
    >
      {shows(prefix) && <Affix id={prefixId}>{prefix}</Affix>}
      <input
        {...rest}
        {...wiring}
        {...(canReveal ? { spellCheck: false, autoCorrect: "off", autoCapitalize: "none" } : undefined)}
        aria-describedby={describedBy}
        ref={setRef}
        className={[styles.native, clearable && styles.clearable, canReveal && styles.revealable].filter(Boolean).join(" ")}
        type={shown ? "text" : type}
        placeholder={clearable ? placeholder || " " : placeholder}
        disabled={disabled}
        onChange={(event) => {
          readDate();
          rest.onChange?.(event);
        }}
        data-psi-input=""
      />
      {shows(suffix) && <Affix id={suffixId}>{suffix}</Affix>}
      {(clearable || canReveal) && (
        <span className={styles.actions}>
          {clearable && (
            <button
              type="button"
              // Not a tab stop, as in Combobox: the keyboard empties a field already.
              tabIndex={-1}
              className={`${styles.button} ${styles.clear}`}
              disabled={disabled}
              aria-label={clearLabel ?? words.clearLabel ?? "Clear"}
              onMouseDown={keepFocus}
              onClick={() => inputRef.current && empty(inputRef.current)}
              data-psi-input-clear=""
            >
              <IconClose size={16} />
            </button>
          )}
          {canReveal && (
            <button
              type="button"
              className={styles.button}
              disabled={disabled}
              aria-label={shown ? (hidePasswordLabel ?? words.hidePasswordLabel ?? "Hide password") : (showPasswordLabel ?? words.showPasswordLabel ?? "Show password")}
              onMouseDown={keepFocus}
              onClick={toggle}
              data-psi-input-reveal=""
            >
              {shown ? <IconEyeOff size={16} /> : <IconEye size={16} />}
            </button>
          )}
        </span>
      )}
    </div>
  );
}

/** Text is hidden from the tree and read as the description, so a `<label>`
 * around the field does not add it to the name. */
function Affix({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span id={id} className={id ? styles.affix : `${styles.affix} ${styles.node}`} aria-hidden={id ? true : undefined}>
      {children}
    </span>
  );
}
