import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent, Ref } from "react";
import { shortDate } from "../Calendar/dateLocale.js";
import { MonthView } from "../Calendar/MonthView.js";
import { dateSetting, useDateSettings } from "../Calendar/useDateSettings.js";
import type { DateSettings } from "../Calendar/useDateSettings.js";
import { FieldContext } from "../Field/Field.js";
import { useGroupWiring } from "../Field/useGroupWiring.js";
import { useFocusRelay } from "../internal/useFocusRelay.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useWords } from "../PsiProvider/words.js";
import { useFormat } from "../PsiProvider/useFormat.js";
import input from "../Input/input.module.css";
import { DateBox, useCalendarOpen } from "./DateBox.js";
import type { DateFieldSize } from "./DateBox.js";
import { patternOf, placeholderOf, writeDate } from "./dateText.js";
import { dateProblem, defaultProblemMessage } from "./problems.js";
import type { DateRangePickerProblem } from "./problems.js";
import { useDateEntry } from "./useDateEntry.js";
import type { DateEntryHandle } from "./useDateEntry.js";
import styles from "./date-picker.module.css";

/** Two digits in every place, and the form that is read in every locale. */
const SAMPLE = "2026-12-24";

export type { DateRangePickerProblem } from "./problems.js";

/** A first and a last day (D203), each `YYYY-MM-DD`, or `null` when there is none. */
export interface DateRange {
  start: string | null;
  end: string | null;
}

export interface DateRangePickerProps
  extends DateSettings, Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "role" | "children"> {
  /** The range, for controlled use. Store every value `onValueChange` gives you,
   * one with a problem too, as with `DatePicker`. */
  value?: DateRange;
  /** The range at first, for uncontrolled use, and after a form reset.
   * @default { start: null, end: null } */
  defaultValue?: DateRange;
  /** Called as either date changes, with both. `problem` says what is wrong, also
   * while the reader still types: with the start, else with the end, or
   * `"reversed"` when the end is before the start. The calendar reports a new
   * range once, when its second day is chosen. */
  onValueChange?: (value: DateRange, problem: DateRangePickerProblem | null) => void;
  /** Called when a problem should show, once its field is left or Enter is
   * pressed, with the field it is in, and with `null, null` when it is solved. */
  onProblemChange?: (problem: DateRangePickerProblem | null, field: "start" | "end" | null) => void;
  /** How the dates are typed and shown: `"dd/MM/yyyy"`. Unset: `PsiProvider
   * formats.dates.format`, then the locale's. */
  format?: string;
  /** A button that empties both fields, while there is something in one. @default false */
  clearable?: boolean;
  /** Words the browser's own message when a problem stops a form from being
   * submitted. The defaults are English, and stand in for an empty string. */
  problemMessage?: (problem: DateRangePickerProblem) => string;
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: DateFieldSize;
  /** Show error styling and set `aria-invalid` on both fields. Inside a Field,
   * the Field's error does. The one with a problem of its own is marked too, once
   * it is left, unless `showProblem` is false. @default false */
  error?: boolean;
  /** Whether a field marks itself for a problem of its own once it is left. When
   * false it waits for `error` or the Field's. @default true */
  showProblem?: boolean;
  /** Whether both dates are needed before a form is submitted. A Field's
   * `required` sets it too. @default false */
  required?: boolean;
  /** @default false */
  disabled?: boolean;
  /** Shows the range and does not let it change. @default false */
  readOnly?: boolean;
  /** The name the first day is submitted under, as a plain date. */
  startName?: string;
  /** The name the last day is submitted under, as a plain date. */
  endName?: string;
  /** The `id` of the form it belongs to, when it is outside it. */
  form?: string;
  /** What the first field is called. @default "Start date" */
  startLabel?: string;
  /** What the second field is called. @default "End date" */
  endLabel?: string;
  /** The line under the calendar while the first day is to be chosen.
   * @default "Choose the start date" */
  startHint?: string;
  /** The line under the calendar while the last day is to be chosen.
   * @default "Choose the end date" */
  endHint?: string;
  /** What the calendar button is called, before the group's own name.
   * @default "Choose dates" */
  openLabel?: string;
  /** The name of the clear button. @default "Clear" */
  clearLabel?: string;
  /** Forwarded ref to the box around both fields. */
  ref?: Ref<HTMLDivElement>;
}

const NONE: DateRange = { start: null, end: null };
const sorted = (a: string, b: string): [string, string] => (a <= b ? [a, b] : [b, a]);

/** Two fields for a first and a last day, with one calendar (D203). Each reads
 * dates as `DatePicker` does. In the calendar the first press is one end and the
 * second the other, in either order, and the days between show while the second
 * is chosen. Closed in between, it keeps the old range.
 *
 * Only the two ends must be available: a range may go over days that
 * `isDateUnavailable` switches off.
 *
 * Inside a Field it is a group with the Field's label and message. `ref`,
 * `className`, `style` and native attributes go to the box around both fields. */
export function DateRangePicker({
  value, defaultValue = NONE, onValueChange, onProblemChange,
  min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today,
  format: ownFormat, clearable = false, problemMessage = defaultProblemMessage,
  size, error = false, showProblem = true, required = false, disabled = false, readOnly = false,
  startName, endName, form, startLabel, endLabel, startHint, endHint, openLabel, clearLabel,
  className, ref, ...rest
}: DateRangePickerProps) {
  const field = useContext(FieldContext);
  const words = useWords("DateRangePicker");
  const { formats } = useFormat();
  const settings = useDateSettings("DateRangePicker", { min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today });
  const { locale } = settings;
  const format = ownFormat ?? formats.dates?.format;

  const startRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLInputElement | null>(null);
  const relayStart = useFocusRelay(startRef);
  const relayEnd = useFocusRelay(endRef);
  const stopRef = useRef<HTMLButtonElement | null>(null);

  // ── What the calendar is in the middle of ──
  const off = disabled || readOnly;
  const { open, times, setOpen } = useCalendarOpen(off);
  const [pressed, setPressed] = useState<string | null>(null);
  const [tracked, setTracked] = useState<string | null>(null);
  // The end that was typed last: the open calendar follows it.
  const [typed, setTyped] = useState<"start" | "end">("start");
  const forget = () => {
    setPressed(null);
    setTracked(null);
  };
  const changeOpen = (next: boolean) => {
    forget();
    setTyped("start");
    setOpen(next);
  };

  // ── Two entries, one value ──
  const reversed = (from: string | null, to: string | null) => (from !== null && to !== null && to < from ? "reversed" : null);
  const problemsOf = (from: Pick<DateEntryHandle["entry"], "value" | "unreadable">, to: Pick<DateEntryHandle["entry"], "value" | "unreadable">) => {
    const first = dateProblem(settings, from.value, from.unreadable);
    const last: DateRangePickerProblem | null = dateProblem(settings, to.value, to.unreadable) ?? reversed(from.value, to.value);
    return { first, last };
  };
  const report = () => {
    const [from, to] = [start.now(), end.now()];
    const { first, last } = problemsOf(from, to);
    onValueChange?.({ start: from.value, end: to.value }, first ?? last);
  };
  const shared = { locale, format, disabled, today: settings.today, min: settings.min, max: settings.max };
  const edited = (which: "start" | "end") => () => {
    forget();
    setTyped(which);
    report();
  };
  const read = (range: DateRange): DateRange => ({
    start: dateSetting("DateRangePicker", range.start),
    end: dateSetting("DateRangePicker", range.end),
  });
  const given = value && read(value);
  const initial = read(defaultValue);
  const start: DateEntryHandle = useDateEntry({
    ...shared,
    inputRef: startRef,
    value: given?.start,
    defaultValue: initial.start,
    problemOf: (date, unreadable) => dateProblem(settings, date, unreadable) ?? reversed(date, end.now().value),
    shownOf: (date, unreadable) => dateProblem(settings, date, unreadable),
    onEdit: edited("start"),
  });
  const end: DateEntryHandle = useDateEntry({
    ...shared,
    inputRef: endRef,
    value: given?.end,
    defaultValue: initial.end,
    problemOf: (date, unreadable) => dateProblem(settings, date, unreadable) ?? reversed(start.now().value, date),
    onEdit: edited("end"),
  });

  const problems = problemsOf(start.entry, end.entry);
  const shownFirst = start.entry.settled ? problems.first : null;
  // The end is judged against a start that is being typed only once it is done.
  const shownLast = end.entry.settled && (problems.last !== "reversed" || start.entry.settled) ? problems.last : null;
  const shownProblem = shownFirst ?? shownLast;
  const shownIn = shownFirst !== null ? "start" : shownLast !== null ? "end" : null;
  const told = useRef("");
  useEffect(() => {
    const now = shownProblem === null ? "" : `${shownIn} ${shownProblem}`;
    if (told.current === now) return;
    told.current = now;
    onProblemChange?.(shownProblem, shownIn);
  }, [shownProblem, shownIn, onProblemChange]);

  const wordsOf = (problem: DateRangePickerProblem | null) =>
    problem === null ? "" : problemMessage(problem) || defaultProblemMessage(problem);
  const [firstValidity, lastValidity] = [wordsOf(problems.first), wordsOf(problems.last)];
  useLayoutEffect(() => {
    startRef.current?.setCustomValidity(firstValidity);
    endRef.current?.setCustomValidity(lastValidity);
  }, [firstValidity, lastValidity]);

  const put = (from: string | null, to: string | null) => {
    const [first, last] = [start.now(), end.now()];
    start.put(from);
    end.put(to);
    if (from !== first.value || to !== last.value || first.unreadable || last.unreadable) report();
  };

  useFormReset(startRef, () => {
    if (!given) return put(initial.start, initial.end);
    start.put(given.start);
    end.put(given.end);
  });

  // ── The calendar: a first press waits for a second ──
  const usable = (date: string | null, problem: DateRangePickerProblem | null) => (problem === null ? date : null);
  const from = usable(start.entry.value, problems.first);
  const to = usable(end.entry.value, problems.last === "reversed" ? null : problems.last);
  // With one end typed, a press chooses the other.
  const anchor = pressed ?? (from !== null && to !== null ? null : (from ?? to));
  const choosesStart = pressed === null && from === null;
  const shown = anchor === null ? [from, to] : sorted(anchor, tracked ?? anchor);

  // ── In a Field ──
  const { named, ...wiring } = useGroupWiring("DateRangePicker", rest, () => startRef.current?.focus());
  const invalid = error || (field?.invalid ?? false);
  const marked = (problem: DateRangePickerProblem | null) => invalid || (showProblem && problem !== null);
  const pattern = placeholderOf(patternOf(locale, format), locale);
  // As wide as the text, and while it is typed at least as a whole date.
  const sample = writeDate(SAMPLE, patternOf(locale, format));
  const startTexts = start.entry.text === "" ? [pattern] : start.entry.finished ? [start.entry.text] : [start.entry.text, sample];
  const needed = required || (field?.required ?? false);

  const inputProps = (entry: DateEntryHandle, problem: DateRangePickerProblem | null, label: string, className: string | undefined) => ({
    type: "text",
    inputMode: "decimal" as const,
    autoComplete: "off",
    className: `${input.native} ${styles.date} ${className}`,
    "aria-label": label,
    "aria-invalid": marked(problem) || undefined,
    value: entry.entry.text,
    placeholder: pattern,
    form,
    disabled,
    readOnly,
    required: needed,
    onChange: entry.handlers.onChange,
    onBlur: entry.handlers.onBlur,
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      entry.handlers.onKeyDown(event);
      if (event.key !== "ArrowDown" || !event.altKey || off) return;
      event.preventDefault();
      entry.settle();
      // Open already: the day is there once what was typed is drawn.
      if (open) queueMicrotask(() => stopRef.current?.focus());
      else changeOpen(true);
    },
  });

  return (
    <DateBox
      {...rest}
      ref={ref}
      role={field?.group ? undefined : "group"}
      aria-label={wiring["aria-label"]}
      aria-labelledby={wiring["aria-labelledby"]}
      aria-describedby={wiring["aria-describedby"]}
      size={size}
      invalid={marked(shownProblem)}
      disabled={disabled}
      off={off}
      inputRef={startRef}
      openLabel={openLabel ?? words.openLabel ?? "Choose dates"}
      label={named ? undefined : rest["aria-label"]}
      labelledBy={rest["aria-labelledby"]}
      chosen={from !== null && to !== null ? `${shortDate(from, locale)} – ${shortDate(to, locale)}` : null}
      clear={
        clearable
          ? {
              label: clearLabel ?? words.clearLabel ?? "Clear",
              empty: start.entry.text === "" && end.entry.text === "",
              onClear: () => {
                forget();
                put(null, null);
              },
            }
          : undefined
      }
      open={open}
      onOpenChange={changeOpen}
      stopRef={stopRef}
      calendar={
        times > 0 && (
          <MonthView
            key={times}
            {...settings}
            range
            // Not before there are two: a single day would be called both.
            ends={anchor !== null ? undefined : [startLabel ?? words.startLabel ?? "Start date", endLabel ?? words.endLabel ?? "End date"]}
            from={shown[0] ?? shown[1] ?? null}
            to={shown[1] ?? shown[0] ?? null}
            open={typed === "end" ? (to ?? from) : (from ?? to)}
            stopRef={stopRef}
            hint={anchor === null || choosesStart ? (startHint ?? words.startHint ?? "Choose the start date") : (endHint ?? words.endHint ?? "Choose the end date")}
            onTrack={setTracked}
            onPick={(date) => {
              if (anchor === null) {
                setPressed(date);
                setTracked(date);
              } else {
                put(...sorted(anchor, date));
                changeOpen(false);
              }
            }}
          />
        )
      }
      className={className}
      data-psi-date-range-picker=""
    >
      <span className={styles.room} data-room={[pattern, sample, SAMPLE].join("\n")}>
        <span className={styles.first} data-text={startTexts.join("\n")}>
          <input {...inputProps(start, shownFirst, startLabel ?? words.startLabel ?? "Start date", styles.start)} ref={startRef} data-psi-date-start="" />
          <span className={`${input.affix} ${styles.dash}`} aria-hidden="true">
            –
          </span>
        </span>
      </span>
      <input {...inputProps(end, shownLast, endLabel ?? words.endLabel ?? "End date", styles.end)} ref={endRef} data-psi-date-end="" />
      {startName !== undefined && <input ref={relayStart} type="hidden" name={startName} form={form} disabled={disabled} value={start.entry.value ?? ""} />}
      {endName !== undefined && <input ref={relayEnd} type="hidden" name={endName} form={form} disabled={disabled} value={end.entry.value ?? ""} />}
    </DateBox>
  );
}
