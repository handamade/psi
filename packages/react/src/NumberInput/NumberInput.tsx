import { useContext, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent, ClipboardEvent, FocusEvent, InputHTMLAttributes, KeyboardEvent, MouseEvent, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useFormat } from "../PsiProvider/useFormat.js";
import { isComposing } from "../internal/isComposing.js";
import { useFocusRelay } from "../internal/useFocusRelay.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useProblemReport } from "../internal/useProblemReport.js";
import type { Cause } from "../internal/useProblemReport.js";
import { CaretKeeper } from "./CaretKeeper.js";
import { addDecimal, compareDecimal, fractionLength, padFraction, toDecimal } from "./decimal.js";
import { notationOf, readNumber, withoutGrouping, writeNumber } from "./notation.js";
import styles from "./number-input.module.css";

type Size = 24 | 32 | 40 | 48;

/** What is wrong with a NumberInput's text (D178): it is no number in this
 * locale, it has more decimal places than `fractionDigits` or
 * `maxFractionDigits`, or it is outside `min` or `max`. */
export type NumberInputProblem = "unreadable" | "too-precise" | "too-low" | "too-high";

/** Why a problem of a NumberInput shows or goes (D210): the text was edited, the
 * field was left, Enter was pressed, or the app set a value or a limit. */
export type NumberInputProblemChangeReason = "typed" | "left" | "entered" | "set";

export interface NumberInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "size" | "value" | "defaultValue" | "min" | "max" | "step" | "role" | "pattern" | "list" | "prefix"
  > {
  /** The number, for controlled use: a plain decimal string such as `"1234.50"`,
   * or `null` for an empty field. A string and not a number, so that no decimal
   * place is lost. Store every value `onValueChange` gives you, one with a
   * problem too: the field goes back to `value`, so an application that stores
   * only good ones stops `30` at its `3` when `min` is 20.
   *
   * Text that cannot be read is `null` already. To empty such a field from
   * outside, set `""` (D210): `null` and `""` are both no number, and a change
   * from one to the other replaces the text. See the Forms guide for React Hook
   * Form. */
  value?: string | null;
  /** The number at first, for uncontrolled use, and after a form reset. @default null */
  defaultValue?: string | null;
  /** Called as the number changes, with a plain decimal string, or `null` when
   * the field is empty or unreadable. `problem` tells those two apart, and says
   * what is wrong with the text at this moment, half typed or not; to show an
   * error, use `onProblemChange`, and check it before you save. `text` is what
   * stands in the field, also when it cannot be read. It is not called when only
   * unreadable text changes, from `a` to `ab`: `onChange` is, at every edit.
   * Changed in 0.49.0: `text` is new. A function passed by its name that has a
   * third parameter of its own gets the text there, so wrap it. */
  onValueChange?: (value: string | null, problem: NumberInputProblem | null, text: string) => void;
  /** Called when there is a problem to show: on leaving the field or pressing
   * Enter, never while a number is half typed, and with `null` once it is solved.
   * A `value` with a problem is reported when it arrives. Turn it into the
   * Field's `error`. Not called when the field unmounts. `reason` says why:
   * `"left"`, also for a field that is disabled; `"entered"`; `"typed"` for an edit
   * that solves the problem or makes it another, and for a field that is filled in
   * without the focus; or `"set"` for a value or a limit from the app. Each problem
   * is told once: leaving after Enter is no second call. See the Forms guide.
   * Changed in 0.49.0: `reason` is new. A function passed by its name that has a
   * second parameter of its own gets the reason there, so wrap it. */
  onProblemChange?: (problem: NumberInputProblem | null, reason: NumberInputProblemChangeReason) => void;
  /** Language tag, such as `"de"`, for the decimal mark, the grouping and the
   * digits. Unset: `PsiProvider formats.locale`, then the runtime's default
   * locale, so set one of them when you render on a server. */
  locale?: string;
  /** Fixed decimal places: 2 shows and reports `12.5` as `12.50`. More places are
   * a problem and are never rounded. With `maxFractionDigits` it is the least
   * number of places. Unset: the places are kept as typed. */
  fractionDigits?: number;
  /** The most decimal places, with none added: with 2, `25` stays `25`, and
   * `25.125` is a problem and is never rounded (D199). With `fractionDigits` too,
   * the places run from that many to this many. */
  maxFractionDigits?: number;
  /** The lowest number accepted. A lower one is reported, not changed. */
  min?: string | number;
  /** The highest number accepted. A higher one is reported, not changed. */
  max?: string | number;
  /** What Arrow Up and Arrow Down add and take; Page Up and Page Down do ten of
   * them. The decimals are exact. With it the field is a spinbutton, without it a
   * text box. It does not limit what may be typed. */
  step?: string | number;
  /** Group digits when the field is left: `1,234,567`. When false, a comma or
   * point that groups is not read either: use it for a rate or a price, where
   * `1.085` pasted into a German field must not become 1085. @default true */
  grouping?: boolean;
  /** Text or an icon before the number, such as `$` or `≈` (D210), as `Input`'s.
   * Text is read once, in the description, before the unit, and may be typed or
   * pasted with the number: `$1,250`, `-$5`. */
  prefix?: ReactNode;
  /** A short unit after the number, such as `%` or `kg`. A screen reader hears it
   * once, in the description. */
  unit?: string;
  /** What a screen reader reads for `unit`, when the symbol reads badly:
   * `"kilograms"`. @default the unit */
  unitLabel?: string;
  /** Words the browser's own message when a problem stops a form from being
   * submitted. The defaults are English, and stand in for an empty string. */
  problemMessage?: (problem: NumberInputProblem) => string;
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: Size;
  /** Show error styling and set `aria-invalid`. Inside a Field, the Field's
   * error does both. The field also does so for a problem of its own, once it is
   * left, unless `showProblem` is false. @default false */
  error?: boolean;
  /** Whether the field marks itself, with the error styling and `aria-invalid`,
   * for a problem of its own once it is left (D199). When false it waits for
   * `error` or the Field's: a form that shows its errors when it is submitted
   * passes `showProblem={submitted}`. `onValueChange` and `onProblemChange` are
   * called either way, and a problem still stops a native submit. @default true */
  showProblem?: boolean;
  /** The name the plain decimal is submitted under. It is on a hidden input
   * beside the field, so `form.elements` finds that one; `focus()` on it goes to
   * the visible field. Do not bind the field by its name, as `register` of React
   * Hook Form does: it would read no value. Pass `value` and `onValueChange`.
   * Changed in 0.48.0: `focus()` on the hidden input did nothing. */
  name?: string;
  /** Forwarded ref to the underlying `<input>` element. */
  ref?: Ref<HTMLInputElement>;
}

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

const PROBLEM_MESSAGES: Record<NumberInputProblem, string> = {
  unreadable: "Enter a number.",
  "too-precise": "Enter fewer decimal places.",
  "too-low": "Enter a higher number.",
  "too-high": "Enter a lower number.",
};
const defaultProblemMessage = (problem: NumberInputProblem) => PROBLEM_MESSAGES[problem];

const PAGE = 10;

/** Replace part of an input's text as typing would: the browser fires `input`
 * and can undo it. `execCommand` is the only call that does both. */
function type(input: HTMLInputElement, text: string) {
  if (document.execCommand?.("insertText", false, text)) return;
  input.setRangeText(text, input.selectionStart ?? 0, input.selectionEnd ?? 0, "end");
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

interface Entry {
  text: string;
  /** What the text says; null when it is empty or unreadable. */
  value: string | null;
  unreadable: boolean;
  /** The text is being edited: it has no grouping, and small differences in
   * `value` do not replace it. */
  editing: boolean;
  /** Not in the middle of typing, so a problem may show. */
  settled: boolean;
  /** The notation the text was written in. */
  written: string;
  /** The caller's `value` as it was given, when this text was last in step with
   * it. */
  given: unknown;
  /** What made the text and its state what they are. */
  cause: Cause<NumberInputProblemChangeReason>;
}

/** Stands for the caller's `value` until it has answered an edit. */
const PENDING = Symbol();

/** A number field for a form: a percentage, an amount, a rate (D178). It reads
 * the locale's own notation, groups digits once it is left, and reports an exact
 * decimal string. Text it cannot read safely stays as typed and is reported,
 * never guessed: `1,5` in English is not 15 and not 1.5. It never rounds or
 * clamps. For a number in a sentence, a code or an identifier, use Input.
 *
 * Inside a Field it is wired as Input is. `ref` and native attributes go to the
 * `<input>`, `className` and `style` to the box. `name` submits the plain
 * decimal. In a form library, bind it with `value` and `onValueChange`: see the
 * Forms guide. */
export function NumberInput({
  value,
  defaultValue = null,
  onValueChange,
  onProblemChange,
  locale: ownLocale,
  fractionDigits,
  maxFractionDigits,
  min,
  max,
  step,
  grouping = true,
  prefix,
  unit,
  unitLabel,
  problemMessage = defaultProblemMessage,
  size,
  error = false,
  showProblem = true,
  className,
  style,
  name,
  form,
  disabled,
  readOnly,
  inputMode,
  onChange,
  onKeyDown,
  onFocus,
  onBlur,
  onMouseDown,
  onPaste,
  ref,
  ...rest
}: NumberInputProps) {
  const field = useContext(FieldContext);
  const unitId = useId();
  const prefixId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputRef.current!, []);
  const relayFocus = useFocusRelay(inputRef);

  const prefixText = typeof prefix === "string" || typeof prefix === "number" || typeof prefix === "bigint" ? String(prefix) : "";

  const { formats } = useFormat();
  const locale = ownLocale ?? formats.locale;
  const notation = notationOf(locale);
  const written = `${locale}|${fractionDigits}|${maxFractionDigits}|${grouping}`;
  const mostDigits = maxFractionDigits === undefined ? fractionDigits : Math.max(maxFractionDigits, fractionDigits ?? 0);
  const lowest = setting(min);
  const highest = setting(max);
  const stepBy = setting(step);

  const write = (decimal: string | null, editing: boolean) =>
    decimal === null ? "" : writeNumber(decimal, notation, grouping && !editing);

  const problemOf = (decimal: string | null, unreadable: boolean): NumberInputProblem | null => {
    if (unreadable) return "unreadable";
    if (decimal === null) return null;
    if (mostDigits !== undefined && fractionLength(decimal) > mostDigits) return "too-precise";
    if (lowest !== null && compareDecimal(decimal, lowest) < 0) return "too-low";
    if (highest !== null && compareDecimal(decimal, highest) > 0) return "too-high";
    return null;
  };

  const given = (input: string | null | undefined) => {
    const decimal = input == null ? null : setting(input);
    return decimal === null ? null : padFraction(decimal, fractionDigits, mostDigits);
  };
  const entryOf = (decimal: string | null, editing: boolean, reason: NumberInputProblemChangeReason = "set"): Entry => ({
    text: write(decimal, editing), value: decimal, unreadable: false, editing, settled: true, written, given: PENDING, cause: { reason },
  });

  const controlled = value !== undefined;
  const [stored, setEntry] = useState<Entry>(() => entryOf(given(controlled ? value : defaultValue), false));

  // The text follows `value` and the notation. While it is edited, the same
  // number written another way ("12.5" for "12.50") does not replace it.
  let entry = stored;
  const incoming = controlled ? given(value) : entry.value;
  const same =
    incoming === entry.value ||
    (entry.editing && incoming !== null && entry.value !== null && compareDecimal(incoming, entry.value) === 0);
  if (!same) entry = entryOf(incoming, entry.editing);
  // Text that cannot be read is null outside already. Another way to write that
  // is the caller's own doing, unless it answers an edit (D210).
  else if (entry.unreadable && entry.given !== PENDING && entry.given !== value) entry = entryOf(null, entry.editing);
  else if (entry.written !== written) {
    entry = entry.unreadable ? { ...entry, written } : entryOf(given(entry.value), entry.editing);
  }
  if (entry.given !== value) entry = { ...entry, given: value };
  if (entry !== stored) setEntry(entry);

  const problem = problemOf(entry.value, entry.unreadable);
  const shownProblem = entry.settled ? problem : null;

  useProblemReport(shownProblem ?? "", [entry.cause], (reason) => onProblemChange?.(shownProblem, reason));

  const validity = problem === null ? "" : problemMessage(problem) || defaultProblemMessage(problem);
  useLayoutEffect(() => {
    inputRef.current?.setCustomValidity(validity);
  }, [validity]);

  // ── Focus: grouping goes, and CaretKeeper keeps the caret on its digit ──
  // Functions of the latest entry: a caller may move the focus from inside
  // onValueChange or onKeyDown, before the entry they changed is rendered.
  const startEditing = () =>
    setEntry((e) => (e.editing ? e : { ...e, text: e.unreadable ? e.text : write(e.value, true), editing: true }));
  const stopEditing = () =>
    setEntry((e) =>
      !e.editing && e.settled
        ? e
        : { ...e, text: e.unreadable ? e.text : write(e.value, false), editing: false, settled: true, cause: { reason: "left" } },
    );
  const latestStartEditing = useRef(startEditing);
  useLayoutEffect(() => {
    latestStartEditing.current = startEditing;
  });

  // A press places the caret after `focus`, from where the text was when the
  // pointer went down, so the text may only move once the press is over. A menu
  // or a drag may take the `mouseup`, and a key needs the text to have moved.
  const endPress = useRef<(() => void) | null>(null);
  const handleMouseDown = (event: MouseEvent<HTMLInputElement>) => {
    onMouseDown?.(event);
    const input = event.currentTarget;
    if (event.button !== 0 || endPress.current || input.matches(":focus")) return;
    const { ownerDocument } = input;
    const ends = ["mouseup", "contextmenu", "dragend"] as const;
    const end = () => {
      endPress.current = null;
      for (const type of ends) ownerDocument.removeEventListener(type, end, true);
      if (inputRef.current?.matches(":focus") && !inputRef.current.readOnly) latestStartEditing.current();
    };
    endPress.current = end;
    for (const type of ends) ownerDocument.addEventListener(type, end, true);
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    onFocus?.(event);
    if (!readOnly && !endPress.current) startEditing();
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    onBlur?.(event);
    endPress.current?.();
    stopEditing();
  };

  // ── Typing ──
  const read = (input: HTMLInputElement) => {
    const text = input.value.trim() === "" ? "" : input.value;
    const decimal = readNumber(text, notation, { grouping, prefix: prefixText, unit });
    const next = decimal === null ? null : padFraction(decimal, fractionDigits, mostDigits);
    const unreadable = text !== "" && next === null;
    const nextProblem = problemOf(next, unreadable);
    const typed = { text, value: next, unreadable, written, given: PENDING, cause: { reason: "typed" as const } };
    const now: Entry = input.matches(":focus")
      ? // A problem on show stays until it is solved. A new one waits.
        { ...typed, editing: true, settled: shownProblem !== null && nextProblem !== null }
      : // Filled in from outside, as a password manager does: no blur follows.
        unreadable
        ? { ...typed, editing: false, settled: true }
        : entryOf(next, false, "typed");
    setEntry(now);
    if (next !== entry.value || nextProblem !== problem) onValueChange?.(next, nextProblem, now.text);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    read(event.currentTarget);
  };

  // An input drops the line breaks of a paste, or makes them spaces, and two
  // lines would read as one number. A tab keeps them apart, and is refused.
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    onPaste?.(event);
    // Null on an event a script made without one.
    const clipboard = event.clipboardData as DataTransfer | null;
    const text = clipboard?.getData("text/plain").trim() ?? "";
    if (event.defaultPrevented || readOnly || !/[\r\n]/.test(text)) return;
    event.preventDefault();
    type(event.currentTarget, text.replace(/\s*[\r\n]\s*/g, "\t"));
  };

  // ── What happened before React was there, or without an event ──
  const readBeforeMount = useRef(read);
  useLayoutEffect(() => {
    // Typed into the server's HTML, or restored by the browser.
    const input = inputRef.current!;
    if (input.value !== input.defaultValue) readBeforeMount.current(input);
  }, []);
  useLayoutEffect(() => {
    // `readOnly` went, or the page hydrated, while the field has the focus. And
    // Chromium fires no `blur` when a focused field is disabled.
    if (disabled) stopEditing();
    else if (!readOnly && !endPress.current && inputRef.current!.matches(":focus")) latestStartEditing.current();
  }, [disabled, readOnly]);

  // ── Keys ──
  const stepped = (steps: number): string | null => {
    if (stepBy === null || entry.unreadable) return null;
    const from = entry.value ?? "0";
    let next = from;
    const by = steps < 0 ? negate(stepBy) : stepBy;
    for (let i = 0; i < Math.abs(steps); i++) next = addDecimal(next, by);
    if (highest !== null && compareDecimal(next, highest) > 0) next = highest;
    if (lowest !== null && compareDecimal(next, lowest) < 0) next = lowest;
    // From past a limit, a step away from the range changes nothing.
    if (entry.value !== null && compareDecimal(next, from) !== Math.sign(steps)) return null;
    return padFraction(next, fractionDigits ?? Math.max(fractionLength(from), fractionLength(stepBy)));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    endPress.current?.();
    if (event.defaultPrevented || isComposing(event) || readOnly) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const input = event.currentTarget;
    if (event.key === "Enter") {
      setEntry((e) => ({ ...e, settled: true, cause: { reason: "entered" } }));
    } else if (event.code === "NumpadDecimal" && /^[.,]$/.test(event.key) && event.key !== notation.decimal) {
      // Some layouts send a point where the locale writes a comma (French), and
      // the other way round. The key means the decimal mark on all of them.
      event.preventDefault();
      type(input, notation.decimal);
    } else if (stepBy !== null) {
      const steps = { ArrowUp: 1, ArrowDown: -1, PageUp: PAGE, PageDown: -PAGE }[event.key];
      if (steps === undefined) return;
      event.preventDefault();
      const next = stepped(steps);
      if (next === null) return;
      input.select();
      type(input, write(next, true));
    }
  };

  useFormReset(inputRef, () => {
    const next = given(controlled ? value : defaultValue);
    setEntry((e) => entryOf(next, e.editing));
    if (!controlled && (next !== entry.value || entry.unreadable)) onValueChange?.(next, problemOf(next, false), write(next, entry.editing));
  });

  // ── Phone keyboards: the pads have no minus, and show the device's own
  // decimal mark, so a pad is asked for only when it can type every value.
  // Read after mounting: a server does not know the device. ──
  const [padHasMark, setPadHasMark] = useState(false);
  useEffect(() => setPadHasMark(notationOf().decimal === notation.decimal), [notation.decimal]);
  const positive = lowest !== null && compareDecimal(lowest, "0") >= 0;
  const pad = !positive ? undefined : mostDigits === 0 ? "numeric" : padHasMark ? "decimal" : undefined;

  const marked = error || (showProblem && shownProblem !== null);
  const wiring = useFieldWiring("NumberInput", rest, { error: marked });
  const describedBy = [prefixText ? prefixId : undefined, unit ? unitId : undefined, wiring["aria-describedby"]].filter(Boolean).join(" ") || undefined;
  const invalid = marked || (field?.invalid ?? false);

  // aria-valuetext always: browsers keep aria-valuenow as a float (Chromium has
  // 1.0850000381469727 for 1.08500), and it is not in the locale's notation.
  const spinbutton =
    stepBy === null
      ? undefined
      : {
          role: "spinbutton",
          "aria-valuenow": entry.value === null ? undefined : attribute(entry.value),
          "aria-valuetext": entry.value === null ? undefined : write(entry.value, false),
          "aria-valuemin": lowest === null ? undefined : attribute(lowest),
          "aria-valuemax": highest === null ? undefined : attribute(highest),
        };

  // Pressing the prefix, the unit, or the box's padding, is pressing the field.
  const handleBoxMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    const input = inputRef.current;
    if (!input || event.target === input || event.button !== 0) return;
    event.preventDefault();
    if (disabled || input.matches(":disabled, :focus")) return;
    input.setSelectionRange(input.value.length, input.value.length);
    input.focus();
  };

  const cls = [styles.box, size === undefined ? styles.sizeDefault : sizeClass[size], invalid && styles.error, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls} style={style} onMouseDown={handleBoxMouseDown} data-psi-number-input="">
      {prefixText && (
        <span id={prefixId} className={styles.unit} aria-hidden="true">
          {prefix}
        </span>
      )}
      {!prefixText && prefix != null && prefix !== "" && typeof prefix !== "boolean" && (
        <span className={`${styles.unit} ${styles.node}`}>{prefix}</span>
      )}
      <CaretKeeper inputRef={inputRef} text={entry.text} editing={entry.editing} strip={(text) => withoutGrouping(text, notation)} />
      <input
        {...rest}
        {...wiring}
        {...spinbutton}
        aria-describedby={describedBy}
        ref={inputRef}
        type="text"
        inputMode={inputMode ?? pad}
        className={styles.native}
        value={entry.text}
        form={form}
        disabled={disabled}
        readOnly={readOnly}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onMouseDown={handleMouseDown}
        onPaste={handlePaste}
      />
      {/* Hidden from the tree and read as the description, so a <label> around
          the field does not add it to the name. */}
      {unit && (
        <span id={unitLabel ? undefined : unitId} className={styles.unit} aria-hidden="true">
          {unit}
        </span>
      )}
      {unit && unitLabel && (
        <span id={unitId} hidden style={{ display: "none" }}>
          {unitLabel}
        </span>
      )}
      {name !== undefined && <input ref={relayFocus} type="hidden" name={name} form={form} disabled={disabled} value={entry.value ?? ""} />}
    </div>
  );
}

const negate = (decimal: string) => (decimal.startsWith("-") ? decimal.slice(1) : `-${decimal}`);

/** React types aria-value* as numbers. The attribute takes the string, which
 * keeps the decimal places. */
const attribute = (decimal: string) => decimal as unknown as number;

const reported = new Set<string>();

/** A decimal from a prop, or null without one. */
function setting(input: string | number | undefined): string | null {
  if (input === undefined) return null;
  const decimal = toDecimal(input);
  if (decimal === null && process.env.NODE_ENV !== "production" && input !== "" && !reported.has(String(input))) {
    reported.add(String(input));
    console.error(
      `NumberInput: "${input}" is not a decimal. Pass a plain one, such as "1234.50", with a point and no grouping, or null for an empty field.`,
    );
  }
  return decimal;
}
