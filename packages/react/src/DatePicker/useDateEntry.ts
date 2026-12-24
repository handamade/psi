import { useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent, FocusEvent, KeyboardEvent, RefObject } from "react";
import { patternOf, readDate, writeDate } from "./dateText.js";

/** One text field that holds a date (D203). */
export interface DateEntry {
  text: string;
  /** What the text says; null when it is empty or unreadable. */
  value: string | null;
  unreadable: boolean;
  /** A problem may show: the text is finished, or its problem was on show. */
  settled: boolean;
  /** Read as finished, and not typed in since. */
  finished: boolean;
  /** The form the text was written in. */
  written: string;
}

interface Options {
  inputRef: RefObject<HTMLInputElement | null>;
  /** The date from outside, for controlled use; undefined without one. */
  value: string | null | undefined;
  defaultValue: string | null;
  locale: string | undefined;
  format: string | undefined;
  today: string;
  min: string | null;
  max: string | null;
  disabled: boolean | undefined;
  problemOf: (value: string | null, unreadable: boolean) => string | null;
  /** The problems that show in this field, where another shows some of them. */
  shownOf?: (value: string | null, unreadable: boolean) => string | null;
  /** The date or its problem changed here, and not from outside. */
  onEdit: (value: string | null, unreadable: boolean) => void;
}

export interface DateEntryHandle {
  entry: DateEntry;
  /** The entry as it is now, also between an event and its render. */
  now: () => DateEntry;
  /** Set the date without reporting it. */
  put: (value: string | null) => void;
  /** Read the text as finished: a two-digit year counts, and a problem shows. */
  settle: () => void;
  handlers: {
    onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    onBlur: (event: FocusEvent<HTMLInputElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  };
}

/** The text and the date of one input, as NumberInput keeps its own (D178). */
export function useDateEntry(options: Options): DateEntryHandle {
  const { inputRef, value, defaultValue, locale, format, today, min, max, disabled } = options;
  const pattern = patternOf(locale, format);
  const written = `${locale ?? ""}|${format ?? ""}`;
  const entryOf = (date: string | null): DateEntry => ({
    text: date === null ? "" : writeDate(date, pattern), value: date, unreadable: false, settled: true, finished: true, written,
  });

  const [stored, setStored] = useState(() => entryOf(value !== undefined ? value : defaultValue));
  // The text follows the date from outside and the form. Another way to write
  // the same date stays while it is typed.
  let entry = stored;
  if (value !== undefined && value !== entry.value) entry = entryOf(value);
  else if (entry.written !== written) entry = entry.unreadable ? { ...entry, written } : entryOf(entry.value);
  if (entry !== stored) setStored(entry);

  // A caller may move the focus from inside its own handler, before the entry
  // that handler changed is rendered.
  const current = useRef(entry);
  const latest = useRef(options);
  useLayoutEffect(() => {
    current.current = entry;
    latest.current = options;
  });
  const set = (next: DateEntry) => {
    current.current = next;
    setStored(next);
  };

  const read = (text: string, finished: boolean) => {
    const before = current.current;
    const { problemOf, shownOf = problemOf, onEdit } = latest.current;
    const date = readDate(text, pattern, { settled: finished, today, min, max });
    const unreadable = date === undefined;
    const problem = problemOf(date ?? null, unreadable);
    const problemBefore = problemOf(before.value, before.unreadable);
    if (finished && !unreadable) set(entryOf(date));
    else {
      set({
        text,
        value: date ?? null,
        unreadable,
        // A problem on show stays until it is solved. A new one waits.
        settled: finished || (before.settled && shownOf(before.value, before.unreadable) !== null && shownOf(date ?? null, unreadable) !== null),
        finished,
        written,
      });
    }
    if ((date ?? null) !== before.value || problem !== problemBefore) onEdit(date ?? null, unreadable);
  };

  const settle = () => {
    const input = inputRef.current;
    if (input && !current.current.finished) read(input.value, true);
  };

  const readBeforeMount = useRef(read);
  useLayoutEffect(() => {
    // Typed into the server's HTML, or restored by the browser.
    const input = inputRef.current!;
    if (input.value !== input.defaultValue) readBeforeMount.current(input.value, !input.matches(":focus"));
  }, [inputRef]);

  const latestSettle = useRef(settle);
  useLayoutEffect(() => {
    latestSettle.current = settle;
  });
  useLayoutEffect(() => {
    // Chromium fires no `blur` when a focused field is disabled.
    if (disabled) latestSettle.current();
  }, [disabled]);

  return {
    entry,
    now: () => current.current,
    put: (date) => set(entryOf(date)),
    settle,
    handlers: {
      onChange: (event) => {
        const input = event.currentTarget;
        // Filled in from outside, as a password manager does: no blur follows.
        read(input.value, !input.matches(":focus"));
      },
      onBlur: settle,
      onKeyDown: (event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) settle();
      },
    },
  };
}
