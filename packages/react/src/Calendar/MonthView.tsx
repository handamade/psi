import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";
import { IconButton } from "../IconButton/IconButton.js";
import { IconChevronLeft } from "../icons/IconChevronLeft.js";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { useWords } from "../PsiProvider/words.js";
import { dayNumber, fullDate, monthTitle, shortDate, weekdayNames } from "./dateLocale.js";
import { addDays, addMonths, clampDate, daysInMonth, monthEnd, monthStart, weekdayOf } from "./isoDate.js";
import type { ResolvedDateSettings, Weekday } from "./useDateSettings.js";
import styles from "./calendar.module.css";

interface MonthViewProps extends ResolvedDateSettings {
  /** The chosen day, or the first and last of the chosen days. */
  from: string | null;
  to: string | null;
  /** The days between them are chosen too. */
  range?: boolean;
  /** What the first and the last day of a range are called. */
  ends?: readonly [string, string];
  /** The day whose month is open. A new one moves the view there. */
  open: string | null;
  onPick: (date: string) => void;
  /** The day under the pointer, or the one the keyboard is on. */
  onTrack?: (date: string) => void;
  /** The day that Tab goes to. */
  stopRef?: RefObject<HTMLButtonElement | null>;
  announce?: boolean;
  previousLabel?: string;
  nextLabel?: string;
  /** A line under the days, above the marks. A new one is announced. */
  hint?: string;
  /** It is closed: a new `hint` is not said. */
  quiet?: boolean;
}

/** One month of days (D203): the grid, its keyboard and its marks. What a press
 * on a day means is its owner's. */
export function MonthView({
  locale, firstDay, today, min, max, isDateUnavailable, marks = [],
  from, to, range = false, ends, open, onPick, onTrack, stopRef,
  announce, previousLabel, nextLabel, hint, quiet = false,
}: MonthViewProps) {
  const id = useId();
  const words = useWords("Calendar");
  const voice = useVoice(announce);
  const [status, setStatus] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);

  // Every day on show can be reached, and the months outside the limits are not
  // shown: a limit's own month is, whole.
  const first = min && monthStart(min);
  // Limits the wrong way round leave min's month, with every day switched off.
  const last = max && monthEnd(min !== null && min > max ? min : max);
  const within = (date: string) => clampDate(date, first, last);

  const [stored, setCursor] = useState(() => clampDate(open ?? today, min, max));
  const [seen, setSeen] = useState(open);
  let cursor = within(stored);
  if (open !== seen) {
    setSeen(open);
    if (open !== null) cursor = within(open);
  }
  if (cursor !== stored) setCursor(cursor);

  // The day that had the focus is gone when the month changes.
  const moved = useRef(false);
  useLayoutEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus();
  }, [cursor]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const month = event.key === "PageDown" ? 1 : event.key === "PageUp" ? -1 : 0;
    if (event.shiftKey && month === 0) return;
    const start = (weekdayOf(cursor) - firstDay + 7) % 7;
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const days = { ArrowRight: forward, ArrowLeft: -forward, ArrowDown: 7, ArrowUp: -7, Home: -start, End: 6 - start }[event.key];
    if (month === 0 && days === undefined) return;
    event.preventDefault();
    const next = within(month !== 0 ? addMonths(cursor, event.shiftKey ? 12 * month : month) : addDays(cursor, days!));
    if (next === cursor) return;
    moved.current = true;
    setCursor(next);
    onTrack?.(next);
  };

  const tell = (line: string) => {
    setStatus(line);
    voice.say(line);
  };
  const latestTell = useRef(tell);
  useLayoutEffect(() => {
    latestTell.current = tell;
  });
  const heard = useRef(hint);
  useEffect(() => {
    if (heard.current === hint) return;
    heard.current = hint;
    if (hint && !quiet) latestTell.current(hint);
  }, [hint, quiet]);

  const turn = (months: number) => {
    const next = within(addMonths(cursor, months));
    setCursor(next);
    tell(monthTitle(next, locale));
  };
  const atStart = first !== null && monthStart(cursor) <= first;
  const atEnd = last !== null && monthEnd(cursor) >= last;

  const start = monthStart(cursor);
  const blank = (weekdayOf(start) - firstDay + 7) % 7;
  const days = Array.from({ length: daysInMonth(cursor) }, (_, i) => addDays(start, i));
  const unavailable = new Map(days.map((date) => [date, isDateUnavailable?.(date, weekdayOf(date) as Weekday) || false]));
  const isOff = (date: string) => (min !== null && date < min) || (max !== null && date > max) || Boolean(unavailable.get(date));
  const reasonOf = (date: string | null) => {
    const reason = date !== null && unavailable.get(date);
    return typeof reason === "string" ? reason : null;
  };
  // Why a day is off (D210): the one under the pointer, else the keyboard's. Its
  // line keeps its room once a month had one, so nothing moves under the pointer.
  const [pointed, setPointed] = useState<string | null>(null);
  const reasonDay = pointed !== null && unavailable.has(pointed) ? pointed : cursor;
  const reason = reasonOf(reasonDay);
  const [hadReason, setHadReason] = useState(false);
  if (!hadReason && days.some(reasonOf)) setHadReason(true);
  const isChosen = (date: string) => from !== null && to !== null && date >= from && date <= to;

  const nameOf = (date: string) =>
    [
      fullDate(date, locale),
      reasonOf(date),
      ...marks.filter((mark) => mark.date === date).map((mark) => mark.label),
      range && ends && date === from && ends[0],
      range && ends && date === to && ends[1],
    ]
      .filter(Boolean)
      .join(", ");

  const cells: (string | null)[] = [...Array<null>(blank).fill(null), ...days];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const day = (date: string) => {
    const off = isOff(date);
    const chosen = isChosen(date);
    const end = chosen && (date === from || date === to);
    return (
      <button
        key={date}
        ref={date === cursor ? stopRef : undefined}
        type="button"
        role="gridcell"
        tabIndex={date === cursor ? 0 : -1}
        className={styles.day}
        aria-label={nameOf(date)}
        aria-selected={chosen || undefined}
        aria-disabled={off || undefined}
        aria-current={date === today ? "date" : undefined}
        data-date={date}
        data-end={end || undefined}
        data-after-chosen={(chosen && date !== from) || undefined}
        data-before-chosen={(chosen && date !== to) || undefined}
        data-marked={marks.some((mark) => mark.date === date) || undefined}
        onFocus={() => setCursor(date)}
        onPointerEnter={() => {
          setPointed(date);
          onTrack?.(date);
        }}
        onClick={() => {
          // Its reason shows, also where a press moves no focus.
          if (off) setCursor(date);
          else onPick(date);
        }}
      >
        {dayNumber(date, locale)}
      </button>
    );
  };

  const hasNotes = marks.length > 0 || hint !== undefined || hadReason;
  return (
    <>
      <div className={styles.header}>
        <div id={`${id}-title`} className={styles.title}>
          {monthTitle(cursor, locale)}
        </div>
        <div className={styles.arrows} onBlur={() => setStatus("")}>
          <IconButton
            type="button"
            variant="ghost"
            aria-label={previousLabel ?? words.previousLabel ?? "Previous month"}
            aria-disabled={atStart || undefined}
            onClick={() => turn(-1)}
          >
            <IconChevronLeft size={16} />
          </IconButton>
          <IconButton
            type="button"
            variant="ghost"
            aria-label={nextLabel ?? words.nextLabel ?? "Next month"}
            aria-disabled={atEnd || undefined}
            onClick={() => turn(1)}
          >
            <IconChevronRight size={16} />
          </IconButton>
        </div>
      </div>
      <div
        ref={gridRef}
        role="grid"
        className={styles.grid}
        aria-labelledby={`${id}-title`}
        aria-describedby={hasNotes ? `${id}-notes` : undefined}
        aria-multiselectable={range || undefined}
        onKeyDown={handleKeyDown}
        onPointerLeave={() => setPointed(null)}
      >
        <div role="row" className={styles.week}>
          {weekdayNames(locale, firstDay).map(({ short, long }) => (
            <div key={long} role="columnheader" className={styles.weekday} aria-label={long}>
              {short}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week.find(Boolean)} role="row" className={styles.week}>
            {week.map((date, i) => (date === null ? <div key={i} role="gridcell" /> : day(date)))}
          </div>
        ))}
      </div>
      {hasNotes && (
        <div id={`${id}-notes`} className={styles.notes}>
          {hint !== undefined && <div>{hint}</div>}
          {marks.map((mark) => (
            <div key={`${mark.date} ${mark.label}`} className={styles.note}>
              {`${mark.label}: ${shortDate(mark.date, locale)}`}
            </div>
          ))}
          {/* In the day's name already. */}
          {hadReason && (
            <div className={styles.reason} aria-hidden="true" data-psi-calendar-reason="">
              {reason !== null && `${reason}: ${shortDate(reasonDay, locale)}`}
            </div>
          )}
        </div>
      )}
      {voice.ownRegion && (
        <span className="psi-sr-only" aria-live="polite" aria-atomic="true" data-psi-calendar-status>
          {status}
        </span>
      )}
    </>
  );
}
