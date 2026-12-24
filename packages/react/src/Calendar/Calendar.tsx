import { useState, useSyncExternalStore } from "react";
import type { HTMLAttributes, Ref } from "react";
import { MonthView } from "./MonthView.js";
import { dateSetting, useDateSettings } from "./useDateSettings.js";
import type { DateSettings } from "./useDateSettings.js";
import styles from "./calendar.module.css";

export type { DateMark, Weekday } from "./useDateSettings.js";

const never = () => () => {};

export interface CalendarProps
  extends DateSettings, Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "role" | "children"> {
  /** The chosen day, for controlled use: `YYYY-MM-DD`, or `null` for none. */
  value?: string | null;
  /** The chosen day at first, for uncontrolled use. @default null */
  defaultValue?: string | null;
  /** Called with the day the reader chooses, `YYYY-MM-DD`. */
  onValueChange?: (value: string) => void;
  /** The name of the button that opens the month before. @default "Previous month" */
  previousLabel?: string;
  /** The name of the button that opens the month after. @default "Next month" */
  nextLabel?: string;
  /** False: no live region says the month its buttons open. It wins over a
   * `PsiProvider`. @default true, or what the PsiProvider says */
  announce?: boolean;
  /** What the day is for: `"Trade date"`. The grid itself is named by its month. */
  "aria-label"?: string;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** A month of days to choose one from, always on the page (D203). For a field
 * that opens one, use `DatePicker`; for a first and a last day, `DateRangePicker`.
 *
 * A date is a plain `YYYY-MM-DD` string, never a `Date`, which can be another day
 * in another time zone. It is not a form control: put the value in a hidden input
 * to submit it. */
export function Calendar({
  value,
  defaultValue = null,
  onValueChange,
  min,
  max,
  isDateUnavailable,
  marks,
  locale,
  firstDayOfWeek,
  today,
  previousLabel,
  nextLabel,
  announce,
  className,
  ref,
  ...rest
}: CalendarProps) {
  const [stored, setStored] = useState(defaultValue);
  const chosen = dateSetting("Calendar", value !== undefined ? value : stored);
  const settings = useDateSettings("Calendar", { min, max, isDateUnavailable, marks, locale, firstDayOfWeek, today });
  const named = rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined;

  // A server's clock is another one, and a stored page is from another day: the
  // reader's own month is drawn anew once the browser is there.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);

  return (
    <div
      {...rest}
      ref={ref}
      role={named ? "group" : undefined}
      className={[styles.calendar, className].filter(Boolean).join(" ")}
      data-psi-calendar=""
    >
      <MonthView
        key={today === undefined && !inBrowser ? "server" : "browser"}
        {...settings}
        from={chosen}
        to={chosen}
        open={chosen}
        onPick={(date) => {
          setStored(date);
          onValueChange?.(date);
        }}
        announce={announce}
        previousLabel={previousLabel}
        nextLabel={nextLabel}
      />
    </div>
  );
}
