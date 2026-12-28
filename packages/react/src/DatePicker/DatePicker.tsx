import { useContext, useLayoutEffect, useRef, useState } from "react";
import type { InputHTMLAttributes, Ref } from "react";
import { fullDate } from "../Calendar/dateLocale.js";
import { MonthView } from "../Calendar/MonthView.js";
import type { DateSettings } from "../Calendar/useDateSettings.js";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useFocusRelay } from "../internal/useFocusRelay.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useProblemReport } from "../internal/useProblemReport.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useWords } from "../PsiProvider/words.js";
import input from "../Input/input.module.css";
import { DateBox, useCalendarOpen } from "./DateBox.js";
import type { DateFieldSize } from "./DateBox.js";
import { dayOf, timeOf } from "./fieldForm.js";
import { dateProblem, problemWords } from "./problems.js";
import type { DatePickerProblem, DatePickerProblemChangeReason } from "./problems.js";
import { TimePanel } from "./TimePanel.js";
import { timeForm } from "./timeText.js";
import type { TimePrecision } from "./timeText.js";
import { useDateEntry } from "./useDateEntry.js";
import { useQuickChoice } from "./useQuickChoice.js";
import { DAY_START, usePickerSettings } from "./usePickerSettings.js";
import styles from "./date-picker.module.css";

export type { DatePickerProblem, DatePickerProblemChangeReason } from "./problems.js";
export type { TimePrecision } from "./timeText.js";

/** A quick choice of `DatePicker` (D210). */
export interface DatePreset {
  /** What its button says: `"Tomorrow"`. */
  label: string;
  /** The date it sets, or how to work it out when it is pressed: `(today) => …`.
   * `today` is the day the calendar marks and `now` the time there,
   * `YYYY-MM-DDTHH:mm:ss`, both in `PsiProvider formats.timeZone` or on the
   * reader's clock.
   * Changed in 0.50.0: it is also worked out when the field is drawn, to mark the
   * choice in force, so let it only return the date. */
  value: string | null | ((today: string, now: string) => string | null);
}

export interface DatePickerProps
  extends DateSettings,
    Omit<
      InputHTMLAttributes<HTMLInputElement>,
      "type" | "size" | "value" | "defaultValue" | "min" | "max" | "step" | "role" | "pattern" | "list"
    > {
  /** The date, for controlled use: `YYYY-MM-DD`, or `null` for an empty field.
   * Store every value `onValueChange` gives you, one with a problem too: the
   * field goes back to `value`, so an application that keeps only good ones
   * takes the text away while it is typed.
   *
   * Text that cannot be read is `null` already. To empty such a field from
   * outside, set `""` (D210): `null` and `""` are both no date, and a change from
   * one to the other replaces the text. See the Forms guide for React Hook Form. */
  value?: string | null;
  /** The date at first, for uncontrolled use, and after a form reset. @default null */
  defaultValue?: string | null;
  /** Called as the date changes, with `YYYY-MM-DD`, or `null` when the field is
   * empty or its text is not a full date yet. `problem` says what is wrong, also
   * while the reader still types. With `time` the date has its time,
   * `YYYY-MM-DDTHH:mm`. `text` is what stands in the field, also when it cannot be
   * read. It is not called when only unreadable text changes, from `2` to `24`:
   * `onChange` is, at every edit.
   * Changed in 0.49.0: `text` is new. A function passed by its name that has a
   * third parameter of its own gets the text there, so wrap it. */
  onValueChange?: (value: string | null, problem: DatePickerProblem | null, text: string) => void;
  /** Called when a problem should show, once the field is left or Enter is
   * pressed, and with `null` when it is solved. Write your message from it.
   * `reason` says why: `"left"`, also for a field that is disabled and for Alt and
   * Down; `"entered"`; `"typed"` for an edit that solves the problem or makes it
   * another, and for a field that is filled in without the focus; `"picked"` for a
   * day, a time or a quick choice; `"cleared"`; or `"set"` for a value or a limit
   * from the app. Each problem is told once: leaving after Enter is no second
   * call. See the Forms guide.
   * Changed in 0.49.0: `reason` is new. A function passed by its name that has a
   * second parameter of its own gets the reason there, so wrap it. */
  onProblemChange?: (problem: DatePickerProblem | null, reason: DatePickerProblemChangeReason) => void;
  /** A time beside the date (D210), to the minute or to the second. Every value is
   * then `YYYY-MM-DDTHH:mm`, or `YYYY-MM-DDTHH:mm:ss`, with no zone: it is what
   * the clock says, and your app knows whose clock. One that is longer is cut.
   * A date without a time, in a prop, typed or chosen, gets `fallbackTime`. `min`
   * and `max` may have a time too: without one, `min` is the start of its day and
   * `max` the end. The clock of 12 or 24 hours is the locale's; `locale="en-US-u-hc-h23"`
   * sets another. In the panel Arrow Up and Down step the hour, the minute, the
   * second or AM and PM, where the caret is (D226). Unset: a date alone. */
  time?: TimePrecision;
  /** The time of a date that has none, `HH:mm` or `HH:mm:ss`, with `time`. It
   * moves into `min` and `max` on their days. @default "00:00" */
  fallbackTime?: string;
  /** Switches times off (D226), with `time`: `(time) => time < "09:00" || time >=
   * "17:00"`. `time` is `HH:mm`, or `HH:mm:ss` with `time="second"`, and `date` its
   * day, `YYYY-MM-DD`. Return the reason in place of `true`, and it stands under
   * the time in the panel. Such a time is the problem `"unavailable"`, as a day
   * that is off. A time that nobody gave, as that of a day pressed in the
   * calendar, moves to the nearest one that is on, so keep it quick: it may be
   * asked for each minute of a day, and by an arrow key for each second. */
  isTimeUnavailable?: (time: string, date: string) => boolean | string | null | undefined;
  /** Quick choices (D210): buttons beside the field, which keep the focus.
   * `[{ label: "Today", value: (today) => today }]`. A date outside `min` and
   * `max` is reported and not moved. With them `className` and `style` go to the
   * element around the field and its buttons. Choices that load later start as
   * `[]`, or the field loses the focus when they come.
   * Changed in 0.50.0: the one whose date the field holds is marked, with
   * `aria-current`. */
  presets?: readonly DatePreset[];
  /** How the date is typed and shown, in place of the locale's form: `dd`, `MM`
   * and `yyyy` with one of `. , / -` or a space between them, such as
   * `"dd/MM/yyyy"`. The year is last, or first as in `"yyyy-MM-dd"`. `d` and `M`
   * write no zero in front. Unset: `PsiProvider formats.dates.format`, then the
   * locale's. The time beside it is always the locale's. */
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
  /** What the time in the panel is called, with `time`. @default "Time" */
  timeLabel?: string;
  /** The button that closes the panel, with `time`. @default "Done" */
  doneLabel?: string;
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
 * last day, use `DateRangePicker`. With `time` the field holds a time too, and
 * the panel has a field for it and stays open until it is done with (D210).
 *
 * Inside a Field it is wired as Input is. `ref` and native attributes go to the
 * `<input>`, `className` and `style` to the box. Alt and Down in the field open
 * the calendar.
 *
 * Changed in 0.51.0: the calendar grows from the field, and in Chromium it is still
 * drawn for 200ms after it closed (D231). Focus, keys and presses do not wait.
 * `--psi-popup-open-scale: 1` leaves only the fade. */
export function DatePicker({
  value, defaultValue = null, onValueChange, onProblemChange,
  min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today,
  time, fallbackTime, isTimeUnavailable, presets, format, clearable = false, problemMessage,
  size, error = false, showProblem = true, openLabel, clearLabel, timeLabel, doneLabel,
  className, style, name, form, disabled, readOnly, placeholder,
  onChange, onKeyDown, onBlur, ref, ...rest
}: DatePickerProps) {
  const field = useContext(FieldContext);
  const words = useWords("DatePicker");
  const { settings, fieldOf, day, words: inWords, clock, drawnAt } = usePickerSettings({
    component: "DatePicker",
    settings: { min, max, isDateUnavailable, marks, locale: ownLocale, firstDayOfWeek, today },
    format,
    time,
    isTimeUnavailable,
  });
  const { locale } = settings;
  // Set in the panel before there is a day for it.
  const [waiting, setWaiting] = useState<string | null>(null);
  const own = fieldOf(fallbackTime, DAY_START, waiting);
  const { rules } = own;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRef = useMergedRef(inputRef, ref);
  const relayFocus = useFocusRelay(inputRef);
  const stopRef = useRef<HTMLButtonElement | null>(null);

  const report = (date: string | null, unreadable = false) => onValueChange?.(date, dateProblem(rules, date, unreadable), now().text);
  const given = value === undefined ? undefined : own.read(value);
  const initial = own.read(defaultValue);
  const { entry, now, put, settle, handlers } = useDateEntry({
    inputRef,
    value: given,
    given: value,
    defaultValue: initial,
    form: own.form,
    disabled,
    problemOf: (date, unreadable) => dateProblem(rules, date, unreadable),
    onEdit: report,
  });

  const problem = dateProblem(rules, entry.value, entry.unreadable);
  const shownProblem = entry.settled ? problem : null;
  useProblemReport(shownProblem ?? "", [entry.cause], (reason) => onProblemChange?.(shownProblem, reason));

  // The type of its problems is narrower than a range's.
  const validity = problemWords(problem, entry.value, rules, problemMessage && (() => problemMessage(problem!)));
  const withChoices = presets !== undefined;
  useLayoutEffect(() => {
    inputRef.current?.setCustomValidity(validity);
    // `time` and `presets` give the field another place, and so another element.
  }, [validity, time, withChoices]);

  const off = Boolean(disabled || readOnly);
  const { open, times, setOpen } = useCalendarOpen(off);
  const changeOpen = (next: boolean) => {
    setWaiting(null);
    setOpen(next);
  };
  const choose = (date: string | null, reason: DatePickerProblemChangeReason) => {
    const before = now();
    put(date, reason);
    if (date !== before.value || before.unreadable) report(date);
  };
  const timeOn = (date: string | null) => (time && date !== null ? timeOf(date) : waiting);

  useFormReset(inputRef, () => (given === undefined ? choose(initial, "set") : put(given, "set")));

  const made = ({ value }: DatePreset, at: [string, string]) => (typeof value === "function" ? value(...at) : value);
  const quick = useQuickChoice({
    labels: presets?.map(({ label }) => label) ?? [],
    held: entry.unreadable ? null : (entry.value ?? ""),
    today: settings.today,
    valueOf: (index) => {
      const date = made(presets![index]!, drawnAt());
      return own.takes(date) ? (own.read(date) ?? "") : null;
    },
  });

  const marked = error || (showProblem && shownProblem !== null);
  const wiring = useFieldWiring("DatePicker", rest, { error: marked });
  const hint = placeholder ?? own.form.placeholder;

  const control = (
    <input
      autoComplete="off"
      // A number pad has no colon.
      inputMode={time ? undefined : "decimal"}
      {...rest}
      {...wiring}
      ref={setRef}
      type="text"
      className={`${input.native} ${styles.date}`}
      value={entry.text}
      placeholder={hint}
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
          settle("left");
          // Open already: the day is there once what was typed is drawn.
          if (open) queueMicrotask(() => stopRef.current?.focus());
          else changeOpen(true);
        }
      }}
    />
  );

  return (
    <DateBox
      timed={time !== undefined}
      choices={presets?.map((preset, index) => ({
        label: preset.label,
        chosen: quick.chosen === index,
        onPress: () => {
          const date = own.read(made(preset, clock()));
          choose(date, "picked");
          quick.press(index, date ?? "");
          return date === null ? "" : inWords(date);
        },
      }))}
      size={size}
      invalid={marked || (field?.invalid ?? false)}
      disabled={disabled}
      off={off}
      inputRef={inputRef}
      openLabel={openLabel ?? words.openLabel ?? "Choose date"}
      label={rest["aria-label"]}
      labelledBy={rest["aria-labelledby"]}
      chosen={entry.value === null ? null : inWords(entry.value, fullDate)}
      clear={clearable ? { label: clearLabel ?? words.clearLabel ?? "Clear", empty: entry.text === "", onClear: () => choose(null, "cleared") } : undefined}
      open={open}
      onOpenChange={changeOpen}
      stopRef={stopRef}
      calendar={
        times > 0 && (
          <>
            <MonthView
              key={times}
              {...settings}
              from={day(entry.value)}
              to={day(entry.value)}
              open={day(entry.value)}
              stopRef={stopRef}
              onPick={(date) => {
                choose(own.on(date, timeOn(now().value), day(now().value)), "picked");
                setWaiting(null);
                // The time is still to come.
                if (!time) setOpen(false);
              }}
            />
            {time && (
              <TimePanel
                key={`times-${times}`}
                explains={isTimeUnavailable !== undefined}
                quiet={!open}
                fields={[
                  {
                    label: timeLabel ?? words.timeLabel ?? "Time",
                    value: timeOn(entry.value) ?? own.time,
                    off: own.timeOff(entry.value),
                    allows: (at) => own.allows(day(now().value), at),
                    onTime: (at) => {
                      const { value: current } = now();
                      if (current === null) setWaiting(at);
                      else choose(`${dayOf(current)}T${at}`, "picked");
                    },
                  },
                ]}
                form={timeForm(locale, time)}
                doneLabel={doneLabel ?? words.doneLabel ?? "Done"}
                onDone={() => changeOpen(false)}
              />
            )}
          </>
        )
      }
      className={className}
      style={style}
    >
      {time ? (
        <span className={styles.whole} data-room={[hint, ...own.longest].join("\n")}>
          {control}
        </span>
      ) : (
        control
      )}
      {name !== undefined && <input ref={relayFocus} type="hidden" name={name} form={form} disabled={disabled} value={entry.value ?? ""} />}
    </DateBox>
  );
}
