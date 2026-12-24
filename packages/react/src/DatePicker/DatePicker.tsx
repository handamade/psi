import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import type { InputHTMLAttributes, Ref } from "react";
import { fullDate } from "../Calendar/dateLocale.js";
import { MonthView } from "../Calendar/MonthView.js";
import { dateSetting, useDateSettings } from "../Calendar/useDateSettings.js";
import type { DateSettings } from "../Calendar/useDateSettings.js";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useFocusRelay } from "../internal/useFocusRelay.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useWords } from "../PsiProvider/words.js";
import { useFormat } from "../PsiProvider/useFormat.js";
import input from "../Input/input.module.css";
import { DateBox, useCalendarOpen } from "./DateBox.js";
import type { DateFieldSize } from "./DateBox.js";
import { patternOf, placeholderOf } from "./dateText.js";
import { dateProblem, defaultProblemMessage } from "./problems.js";
import type { DatePickerProblem } from "./problems.js";
import { useDateEntry } from "./useDateEntry.js";
import styles from "./date-picker.module.css";

export type { DatePickerProblem } from "./problems.js";

export interface DatePickerProps
  extends DateSettings,
    Omit<
      InputHTMLAttributes<HTMLInputElement>,
      "type" | "size" | "value" | "defaultValue" | "min" | "max" | "step" | "role" | "pattern" | "list"
    > {
  /** The date, for controlled use: `YYYY-MM-DD`, or `null` for an empty field.
   * Store every value `onValueChange` gives you, one with a problem too: the
   * field goes back to `value`, so an application that keeps only good ones
   * takes the text away while it is typed. */
  value?: string | null;
  /** The date at first, for uncontrolled use, and after a form reset. @default null */
  defaultValue?: string | null;
  /** Called as the date changes, with `YYYY-MM-DD`, or `null` when the field is
   * empty or its text is not a full date yet. `problem` says what is wrong, also
   * while the reader still types. */
  onValueChange?: (value: string | null, problem: DatePickerProblem | null) => void;
  /** Called when a problem should show, once the field is left or Enter is
   * pressed, and with `null` when it is solved. Write your message from it. */
  onProblemChange?: (problem: DatePickerProblem | null) => void;
  /** How the date is typed and shown, in place of the locale's form: `dd`, `MM`
   * and `yyyy` with one of `. , / -` or a space between them, such as
   * `"dd/MM/yyyy"`. The year is last, or first as in `"yyyy-MM-dd"`. `d` and `M`
   * write no zero in front. Unset: `PsiProvider formats.dates.format`, then the
   * locale's. */
  format?: string;
  /** A button that empties the field, while there is something in it. @default false */
  clearable?: boolean;
  /** Words the browser's own message when a problem stops a form from being
   * submitted. The defaults are English, and stand in for an empty string. */
  problemMessage?: (problem: DatePickerProblem) => string;
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: DateFieldSize;
  /** Show error styling and set `aria-invalid`. Inside a Field, the Field's
   * error does both. The field also does so for a problem of its own, once it is
   * left, unless `showProblem` is false. @default false */
  error?: boolean;
  /** Whether the field marks itself for a problem of its own once it is left. When
   * false it waits for `error` or the Field's: a form that shows its errors when
   * it is submitted passes `showProblem={submitted}`. @default true */
  showProblem?: boolean;
  /** What the calendar button is called, before the field's own name.
   * @default "Choose date" */
  openLabel?: string;
  /** The name of the clear button. @default "Clear" */
  clearLabel?: string;
  /** The name the plain date is submitted under. It is on a hidden input beside
   * the field: `focus()` on that one goes to the visible field. In a form
   * library, bind the field with `value` and `onValueChange`. */
  name?: string;
  /** Forwarded ref to the visible `<input>` element. */
  ref?: Ref<HTMLInputElement>;
}

/** A field for one date that can be typed into, with a calendar beside it
 * (D203). It reads the locale's own order, `24/12/2026` or `12/24/2026`, with
 * any of `. , / -` or spaces between, and reports a plain `YYYY-MM-DD`. Text it
 * cannot read stays as typed and is reported, never guessed, and a date outside
 * `min` and `max` is not moved.
 *
 * For any day at all, in the browser's own language, `Input type="date"` is
 * enough. Use this one when some days are switched off, when you mark a date you
 * worked out, or when the form of a date must follow your app. For a first and a
 * last day, use `DateRangePicker`.
 *
 * Inside a Field it is wired as Input is. `ref` and native attributes go to the
 * `<input>`, `className` and `style` to the box. Alt and Down in the field open
 * the calendar. */
export function DatePicker({
  value, defaultValue = null, onValueChange, onProblemChange,
  min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today,
  format: ownFormat, clearable = false, problemMessage = defaultProblemMessage,
  size, error = false, showProblem = true, openLabel, clearLabel,
  className, style, name, form, disabled, readOnly, placeholder,
  onChange, onKeyDown, onBlur, ref, ...rest
}: DatePickerProps) {
  const field = useContext(FieldContext);
  const words = useWords("DatePicker");
  const { formats } = useFormat();
  const settings = useDateSettings("DatePicker", { min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today });
  const { locale } = settings;
  const format = ownFormat ?? formats.dates?.format;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRef = useMergedRef(inputRef, ref);
  const relayFocus = useFocusRelay(inputRef);
  const stopRef = useRef<HTMLButtonElement | null>(null);

  const report = (date: string | null, unreadable = false) => onValueChange?.(date, dateProblem(settings, date, unreadable));
  const given = value === undefined ? undefined : dateSetting("DatePicker", value);
  const initial = dateSetting("DatePicker", defaultValue);
  const { entry, now, put, settle, handlers } = useDateEntry({
    inputRef,
    value: given,
    defaultValue: initial,
    locale, format, disabled,
    today: settings.today, min: settings.min, max: settings.max,
    problemOf: (date, unreadable) => dateProblem(settings, date, unreadable),
    onEdit: report,
  });

  const problem = dateProblem(settings, entry.value, entry.unreadable);
  const shownProblem = entry.settled ? problem : null;
  const told = useRef<DatePickerProblem | null>(null);
  useEffect(() => {
    if (told.current === shownProblem) return;
    told.current = shownProblem;
    onProblemChange?.(shownProblem);
  }, [shownProblem, onProblemChange]);

  const validity = problem === null ? "" : problemMessage(problem) || defaultProblemMessage(problem);
  useLayoutEffect(() => {
    inputRef.current?.setCustomValidity(validity);
  }, [validity]);

  const off = Boolean(disabled || readOnly);
  const { open, times, setOpen } = useCalendarOpen(off);
  const choose = (date: string | null) => {
    const before = now();
    put(date);
    if (date !== before.value || before.unreadable) report(date);
  };

  useFormReset(inputRef, () => (given === undefined ? choose(initial) : put(given)));

  const marked = error || (showProblem && shownProblem !== null);
  const wiring = useFieldWiring("DatePicker", rest, { error: marked });

  return (
    <DateBox
      size={size}
      invalid={marked || (field?.invalid ?? false)}
      disabled={disabled}
      off={off}
      inputRef={inputRef}
      openLabel={openLabel ?? words.openLabel ?? "Choose date"}
      label={rest["aria-label"]}
      labelledBy={rest["aria-labelledby"]}
      chosen={entry.value === null ? null : fullDate(entry.value, locale)}
      clear={clearable ? { label: clearLabel ?? words.clearLabel ?? "Clear", empty: entry.text === "", onClear: () => choose(null) } : undefined}
      open={open}
      onOpenChange={setOpen}
      stopRef={stopRef}
      calendar={
        times > 0 && (
          <MonthView
            key={times}
            {...settings}
            from={entry.value}
            to={entry.value}
            open={entry.value}
            stopRef={stopRef}
            onPick={(date) => {
              choose(date);
              setOpen(false);
            }}
          />
        )
      }
      className={className}
      style={style}
      data-psi-input-box=""
      data-psi-date-picker=""
    >
      <input
        autoComplete="off"
        inputMode="decimal"
        {...rest}
        {...wiring}
        ref={setRef}
        type="text"
        className={`${input.native} ${styles.date}`}
        value={entry.text}
        placeholder={placeholder ?? placeholderOf(patternOf(locale, format), locale)}
        form={form}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(event) => {
          onChange?.(event);
          handlers.onChange(event);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          handlers.onBlur(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          handlers.onKeyDown(event);
          if (event.key === "ArrowDown" && event.altKey && !off) {
            event.preventDefault();
            settle();
            // Open already: the day is there once what was typed is drawn.
            if (open) queueMicrotask(() => stopRef.current?.focus());
            else setOpen(true);
          }
        }}
      />
      {name !== undefined && <input ref={relayFocus} type="hidden" name={name} form={form} disabled={disabled} value={entry.value ?? ""} />}
    </DateBox>
  );
}
