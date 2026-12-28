import { useContext, useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent, Ref } from "react";
import { shortDate } from "../Calendar/dateLocale.js";
import { MonthView } from "../Calendar/MonthView.js";
import type { DateSettings } from "../Calendar/useDateSettings.js";
import { FieldContext } from "../Field/Field.js";
import { useGroupWiring } from "../Field/useGroupWiring.js";
import { useFocusRelay } from "../internal/useFocusRelay.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useProblemReport } from "../internal/useProblemReport.js";
import { useWords } from "../PsiProvider/words.js";
import input from "../Input/input.module.css";
import { DateBox, useCalendarOpen } from "./DateBox.js";
import type { DateFieldSize } from "./DateBox.js";
import { dayOf, timeOf } from "./fieldForm.js";
import { dateProblem, problemWords } from "./problems.js";
import type { DatePickerProblemChangeReason, DateRangePickerProblem } from "./problems.js";
import { TimePanel } from "./TimePanel.js";
import { timeForm } from "./timeText.js";
import type { TimePrecision } from "./timeText.js";
import { useDateEntry } from "./useDateEntry.js";
import type { DateEntryHandle } from "./useDateEntry.js";
import { useQuickChoice } from "./useQuickChoice.js";
import { DAY_END, DAY_START, usePickerSettings } from "./usePickerSettings.js";
import styles from "./date-picker.module.css";

export type { DateRangePickerProblem } from "./problems.js";

/** A first and a last day (D203), each `YYYY-MM-DD`, or `null` when there is none.
 * With `time` each has its time, `YYYY-MM-DDTHH:mm` (D210). */
export interface DateRange {
  start: string | null;
  end: string | null;
}

/** A quick choice of `DateRangePicker` (D210). */
export interface DateRangePreset {
  /** What its button says: `"Last 7 days"`. */
  label: string;
  /** The range it sets, or how to work it out when it is pressed:
   * `(today) => ({ start: today, end: today })`. `today` is the day the calendar
   * marks and `now` the time there, `YYYY-MM-DDTHH:mm:ss`, both in `PsiProvider
   * formats.timeZone` or on the reader's clock.
   * Changed in 0.50.0: it is also worked out when the fields are drawn, to mark the
   * choice in force, so let it only return the range. */
  value: DateRange | ((today: string, now: string) => DateRange);
}

export interface DateRangePickerProps
  extends DateSettings, Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "role" | "children"> {
  /** The range, for controlled use. Store every value `onValueChange` gives you,
   * one with a problem too, as with `DatePicker`. To empty fields whose text
   * cannot be read, change an end from `null` to `""` or back (D210): a change of
   * either replaces the unreadable text of both. */
  value?: DateRange;
  /** The range at first, for uncontrolled use, and after a form reset.
   * @default { start: null, end: null } */
  defaultValue?: DateRange;
  /** Called as either date changes, with both. `problem` says what is wrong, also
   * while the reader still types: with the start, else with the end, or
   * `"reversed"` when the end is before the start. The calendar reports a new
   * range once, when its second day is chosen. `text` is what stands in the two
   * fields, also when it cannot be read. It is not called when only unreadable
   * text changes, from `2` to `24`: `onInput` is, at every edit, and its
   * `event.target` is the field, with `data-psi-date-start` or
   * `data-psi-date-end`.
   * Changed in 0.49.0: `text` is new. A function passed by its name that has a
   * third parameter of its own gets the text there, so wrap it. */
  onValueChange?: (value: DateRange, problem: DateRangePickerProblem | null, text: { start: string; end: string }) => void;
  /** Called when a problem should show, once its field is left or Enter is
   * pressed, with the field it is in, and with `null, null` when it is solved.
   * `reason` says why, as on `DatePicker`.
   * Changed in 0.49.0: `reason` is new. A function passed by its name that has a
   * third parameter of its own gets the reason there, so wrap it. */
  onProblemChange?: (problem: DateRangePickerProblem | null, field: "start" | "end" | null, reason: DatePickerProblemChangeReason) => void;
  /** A time beside each date (D210), as on `DatePicker`: every date is then
   * `YYYY-MM-DDTHH:mm`, or `YYYY-MM-DDTHH:mm:ss`, with no zone. A date without a
   * time, in a prop, typed or chosen, starts at 00:00, or ends at 23:59, or
   * 23:59:59 to the second, so one day is the whole of it. Where there is no room
   * for both on one line the end goes under the start. In the panel Arrow Up and
   * Down step the times (D226). */
  time?: TimePrecision;
  /** The times of dates that have none, with `time`: `{ start: "09:00", end:
   * "17:00" }`. A range that ends before its end, and not with it, takes `{ end:
   * "00:00" }`. @default { start: "00:00", end: "23:59" } */
  fallbackTimes?: { start?: string; end?: string };
  /** Switches times off (D226), with `time`: `(time) => time < "09:00" || time >=
   * "17:00"`. `time` is `HH:mm`, or `HH:mm:ss` with `time="second"`, and `date` its
   * day, `YYYY-MM-DD`. The third argument is the end it is asked for. Return the
   * reason in place of `true`, and it stands under the times in the panel. Such a
   * time is the problem `"unavailable"`, as a day that is off. A time that nobody
   * gave, as that of a day pressed in the calendar, moves to the nearest one that
   * is on, so keep it quick: it may be asked for each minute of a day, and by an
   * arrow key for each second. */
  isTimeUnavailable?: (time: string, date: string, end: "start" | "end") => boolean | string | null | undefined;
  /** Quick choices (D210): buttons beside the fields, which keep the focus.
   * `[{ label: "Today", value: (today) => ({ start: today, end: today }) }]`. A
   * press reports once and says the range once. A range outside `min` and `max`
   * is reported and not moved. With them `className`, `style`, `ref` and native
   * attributes go to the element around the fields and their buttons. Choices
   * that load later start as `[]`, or a field loses the focus when they come.
   * Changed in 0.50.0: the one whose range the fields hold is marked, with
   * `aria-current`. */
  presets?: readonly DateRangePreset[];
  /** How the dates are typed and shown: `"dd/MM/yyyy"`. Unset: `PsiProvider
   * formats.dates.format`, then the locale's. A time is always the locale's. */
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
  /** What the start's time in the panel is called, with `time`. @default "Start time" */
  startTimeLabel?: string;
  /** What the end's time in the panel is called, with `time`. @default "End time" */
  endTimeLabel?: string;
  /** The button that closes the panel, with `time`. @default "Done" */
  doneLabel?: string;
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
 * is chosen. Closed in between, it keeps the old range. With `time` it stays
 * open for the two times until it is done with (D210).
 *
 * Only the two ends must be available: a range may go over days that
 * `isDateUnavailable` switches off.
 *
 * Inside a Field it is a group with the Field's label and message. `ref`,
 * `className`, `style` and native attributes go to the box around both fields.
 *
 * Changed in 0.51.0: the calendar grows from the field, and in Chromium it is still
 * drawn for 200ms after it closed (D231). Focus, keys and presses do not wait.
 * `--psi-popup-open-scale: 1` leaves only the fade. */
export function DateRangePicker({
  value, defaultValue = NONE, onValueChange, onProblemChange,
  min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today,
  time, fallbackTimes, isTimeUnavailable, presets, format, clearable = false, problemMessage,
  size, error = false, showProblem = true, required = false, disabled = false, readOnly = false,
  startName, endName, form, startLabel, endLabel, startHint, endHint, openLabel, clearLabel,
  startTimeLabel, endTimeLabel, doneLabel,
  className, ref, ...rest
}: DateRangePickerProps) {
  const field = useContext(FieldContext);
  const words = useWords("DateRangePicker");
  const { settings, fieldOf, day, words: inWords, clock, drawnAt } = usePickerSettings({
    component: "DateRangePicker",
    settings: { min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today },
    format,
    time,
    isTimeUnavailable,
  });
  const { locale } = settings;
  // Set in the panel before there is a day for them.
  const [waiting, setWaiting] = useState<{ start?: string; end?: string }>({});
  const ownStart = fieldOf(fallbackTimes?.start, DAY_START, waiting.start, "start");
  const ownEnd = fieldOf(fallbackTimes?.end, DAY_END, waiting.end, "end");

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
  // Both days are chosen and the times are still to come: the hint says the range.
  const [chosen, setChosen] = useState(false);
  const forget = () => {
    setPressed(null);
    setTracked(null);
    setChosen(false);
  };
  const changeOpen = (next: boolean) => {
    forget();
    setWaiting({});
    setTyped("start");
    setOpen(next);
  };

  // ── Two entries, one value ──
  const reversed = (from: string | null, to: string | null) => (from !== null && to !== null && to < from ? "reversed" : null);
  const problemsOf = (from: Pick<DateEntryHandle["entry"], "value" | "unreadable">, to: Pick<DateEntryHandle["entry"], "value" | "unreadable">) => {
    const first = dateProblem(ownStart.rules, from.value, from.unreadable);
    const last: DateRangePickerProblem | null = dateProblem(ownEnd.rules, to.value, to.unreadable) ?? reversed(from.value, to.value);
    return { first, last };
  };
  const report = () => {
    const [from, to] = [start.now(), end.now()];
    const { first, last } = problemsOf(from, to);
    onValueChange?.({ start: from.value, end: to.value }, first ?? last, { start: from.text, end: to.text });
  };
  const edited = (which: "start" | "end") => () => {
    forget();
    setTyped(which);
    // The answer comes for both.
    (which === "start" ? end : start).awaitAnswer();
    report();
  };
  const read = (range: DateRange): DateRange => ({ start: ownStart.read(range.start), end: ownEnd.read(range.end) });
  const given = value && read(value);
  const initial = read(defaultValue);
  // A change of either end replaces what cannot be read in both (D210).
  const shared = { given: value && JSON.stringify([value.start, value.end]), disabled };
  const start: DateEntryHandle = useDateEntry({
    ...shared,
    form: ownStart.form,
    inputRef: startRef,
    value: given?.start,
    defaultValue: initial.start,
    problemOf: (date, unreadable) => dateProblem(ownStart.rules, date, unreadable) ?? reversed(date, end.now().value),
    shownOf: (date, unreadable) => dateProblem(ownStart.rules, date, unreadable),
    onEdit: edited("start"),
  });
  const end: DateEntryHandle = useDateEntry({
    ...shared,
    form: ownEnd.form,
    inputRef: endRef,
    value: given?.end,
    defaultValue: initial.end,
    problemOf: (date, unreadable) => dateProblem(ownEnd.rules, date, unreadable) ?? reversed(start.now().value, date),
    onEdit: edited("end"),
  });

  const problems = problemsOf(start.entry, end.entry);
  const shownFirst = start.entry.settled ? problems.first : null;
  // The end is judged against a start that is being typed only once it is done.
  const shownLast = end.entry.settled && (problems.last !== "reversed" || start.entry.settled) ? problems.last : null;
  const shownProblem = shownFirst ?? shownLast;
  const shownIn = shownFirst !== null ? "start" : shownLast !== null ? "end" : null;
  useProblemReport(shownProblem === null ? "" : `${shownIn} ${shownProblem}`, [start.entry.cause, end.entry.cause], (reason) =>
    onProblemChange?.(shownProblem, shownIn, reason),
  );

  const [firstValidity, lastValidity] = [
    problemWords(problems.first, start.entry.value, ownStart.rules, problemMessage),
    problemWords(problems.last, end.entry.value, ownEnd.rules, problemMessage),
  ];
  const withChoices = presets !== undefined;
  useLayoutEffect(() => {
    startRef.current?.setCustomValidity(firstValidity);
    endRef.current?.setCustomValidity(lastValidity);
    // `time` and `presets` give the fields another place, and so other elements.
  }, [firstValidity, lastValidity, time, withChoices]);

  const put = (from: string | null, to: string | null, reason: DatePickerProblemChangeReason) => {
    const [first, last] = [start.now(), end.now()];
    start.put(from, reason);
    end.put(to, reason);
    if (from !== first.value || to !== last.value || first.unreadable || last.unreadable) report();
  };

  useFormReset(startRef, () => {
    if (!given) return put(initial.start, initial.end, "set");
    start.put(given.start, "set");
    end.put(given.end, "set");
  });

  // ── The calendar: a first press waits for a second ──
  // By the day alone: one whose time is off, or outside the limits, is chosen all the same (D226).
  const dayRules = { min: settings.min ?? null, max: settings.max ?? null, isDateUnavailable };
  const usable = ({ value: date, unreadable }: DateEntryHandle["entry"]) => (dateProblem(dayRules, day(date), unreadable) === null ? day(date) : null);
  const from = usable(start.entry);
  const to = usable(end.entry);
  // With one end typed, a press chooses the other.
  const anchor = pressed ?? (from !== null && to !== null ? null : (from ?? to));
  const choosesStart = pressed === null && from === null;
  const shown = anchor === null ? [from, to] : sorted(anchor, tracked ?? anchor);

  // The times belong to the two ends, whichever day was pressed first.
  const timeOn = (date: string | null, which: "start" | "end") => (time && date !== null ? timeOf(date) : (waiting[which] ?? null));
  const pick = (date: string) => {
    if (anchor === null) {
      setPressed(date);
      setTracked(date);
      setChosen(false);
      return;
    }
    const [first, last] = sorted(anchor, date);
    const [was, until] = [start.now().value, end.now().value];
    put(ownStart.on(first, timeOn(was, "start"), day(was)), ownEnd.on(last, timeOn(until, "end"), day(until)), "picked");
    if (!time) return changeOpen(false);
    forget();
    setWaiting({});
    setChosen(true);
    // The month on show is that of the day with the focus.
    setTyped(date === first ? "start" : "end");
  };
  const inOneLine = (first: string | null, last: string | null, words: (date: string) => string) =>
    [first, last].filter((date) => date !== null).map((date) => words(date)).join(" – ");
  const shortDay = (date: string) => shortDate(date, locale);
  const hint =
    chosen && from !== null && to !== null
      ? inOneLine(from, to, shortDay)
      : anchor === null || choosesStart
        ? (startHint ?? words.startHint ?? "Choose the start date")
        : (endHint ?? words.endHint ?? "Choose the end date");

  // ── Quick choices ──
  const made = ({ value: range }: DateRangePreset, at: [string, string]) => (typeof range === "function" ? range(...at) : range);
  const written = (range: DateRange) => `${range.start ?? ""}/${range.end ?? ""}`;
  const quick = useQuickChoice({
    labels: presets?.map(({ label }) => label) ?? [],
    held: start.entry.unreadable || end.entry.unreadable ? null : written({ start: start.entry.value, end: end.entry.value }),
    today: settings.today,
    valueOf: (index) => {
      const range = made(presets![index]!, drawnAt());
      return ownStart.takes(range.start) && ownEnd.takes(range.end) ? written(read(range)) : null;
    },
  });

  // ── In a Field ──
  const { named, ...wiring } = useGroupWiring("DateRangePicker", rest, () => startRef.current?.focus());
  const invalid = error || (field?.invalid ?? false);
  const marked = (problem: DateRangePickerProblem | null) => invalid || (showProblem && problem !== null);
  // As wide as the text, and while it is typed at least as a whole date.
  const { placeholder } = ownStart.form;
  const { longest } = ownStart;
  const startTexts = start.entry.text === "" ? [placeholder] : start.entry.finished ? [start.entry.text] : [start.entry.text, ...longest.slice(0, -1)];
  const needed = required || (field?.required ?? false);

  const inputProps = (entry: DateEntryHandle, problem: DateRangePickerProblem | null, label: string, className: string | undefined) => ({
    type: "text",
    // A number pad has no colon.
    inputMode: time ? undefined : ("decimal" as const),
    autoComplete: "off",
    className: `${input.native} ${styles.date} ${className}`,
    "aria-label": label,
    "aria-invalid": marked(problem) || undefined,
    value: entry.entry.text,
    placeholder: entry === start ? placeholder : ownEnd.form.placeholder,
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
      entry.settle("left");
      // Open already: the day is there once what was typed is drawn.
      if (open) queueMicrotask(() => stopRef.current?.focus());
      else changeOpen(true);
    },
  });

  const [firstLabel, lastLabel] = [startLabel ?? words.startLabel ?? "Start date", endLabel ?? words.endLabel ?? "End date"];
  const startField = (
    <span className={styles.room} data-room={[placeholder, ...longest].join("\n")}>
      <span className={styles.first} data-text={startTexts.join("\n")}>
        <input {...inputProps(start, shownFirst, firstLabel, styles.start)} ref={startRef} data-psi-date-start="" />
        <span className={`${input.affix} ${styles.dash}`} aria-hidden="true">
          –
        </span>
      </span>
    </span>
  );
  const endField = <input {...inputProps(end, shownLast, lastLabel, styles.end)} ref={endRef} data-psi-date-end="" />;
  const timeField = (which: "start" | "end") => {
    const [entry, own] = which === "start" ? [start, ownStart] : [end, ownEnd];
    return {
      label:
        which === "start"
          ? (startTimeLabel ?? words.startTimeLabel ?? "Start time")
          : (endTimeLabel ?? words.endTimeLabel ?? "End time"),
      value: timeOn(entry.entry.value, which) ?? own.time,
      off: own.timeOff(entry.entry.value),
      allows: (at: string) => own.allows(day(entry.now().value), at),
      onTime: (at: string) => {
        const { value: current } = entry.now();
        if (current === null) return setWaiting((times) => ({ ...times, [which]: at }));
        const next = `${dayOf(current)}T${at}`;
        if (next === current) return;
        // The other field keeps its text, also one that cannot be read.
        entry.put(next, "picked");
        (which === "start" ? end : start).awaitAnswer();
        report();
      },
    };
  };

  return (
    <DateBox
      {...rest}
      ref={ref}
      range
      timed={time !== undefined}
      choices={presets?.map((preset, index) => ({
        label: preset.label,
        chosen: quick.chosen === index,
        onPress: () => {
          const next = read(made(preset, clock()));
          forget();
          put(next.start, next.end, "picked");
          quick.press(index, written(next));
          return !time && next.start === next.end ? inOneLine(next.start, null, inWords) : inOneLine(next.start, next.end, inWords);
        },
      }))}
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
      chosen={from !== null && to !== null ? inOneLine(start.entry.value, end.entry.value, inWords) : null}
      clear={
        clearable
          ? {
              label: clearLabel ?? words.clearLabel ?? "Clear",
              empty: start.entry.text === "" && end.entry.text === "",
              onClear: () => {
                forget();
                put(null, null, "cleared");
              },
            }
          : undefined
      }
      open={open}
      onOpenChange={changeOpen}
      stopRef={stopRef}
      calendar={
        times > 0 && (
          <>
            <MonthView
              key={times}
              {...settings}
              range
              // Not before there are two: a single day would be called both.
              ends={anchor !== null ? undefined : [firstLabel, lastLabel]}
              from={shown[0] ?? shown[1] ?? null}
              to={shown[1] ?? shown[0] ?? null}
              open={typed === "end" ? (to ?? from) : (from ?? to)}
              stopRef={stopRef}
              hint={hint}
              quiet={!open}
              onTrack={setTracked}
              onPick={pick}
            />
            {time && (
              <TimePanel
                key={`times-${times}`}
                explains={isTimeUnavailable !== undefined}
                quiet={!open}
                fields={[timeField("start"), timeField("end")]}
                form={timeForm(locale, time)}
                doneLabel={doneLabel ?? words.doneLabel ?? "Done"}
                onDone={() => changeOpen(false)}
              />
            )}
          </>
        )
      }
      className={className}
    >
      {time ? (
        <span className={styles.lines}>
          {startField}
          <span className={styles.whole} data-room={[ownEnd.form.placeholder, ...ownEnd.longest].join("\n")}>
            {endField}
          </span>
        </span>
      ) : (
        <>
          {startField}
          {endField}
        </>
      )}
      {startName !== undefined && <input ref={relayStart} type="hidden" name={startName} form={form} disabled={disabled} value={start.entry.value ?? ""} />}
      {endName !== undefined && <input ref={relayEnd} type="hidden" name={endName} form={form} disabled={disabled} value={end.entry.value ?? ""} />}
    </DateBox>
  );
}
