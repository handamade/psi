import { useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent, FocusEvent, KeyboardEvent, RefObject } from "react";
import { isComposing } from "../internal/isComposing.js";
import type { Cause } from "../internal/useProblemReport.js";
import type { FieldForm } from "./fieldForm.js";
import type { DatePickerProblemChangeReason as Reason } from "./problems.js";

/** Stands for the caller's `value` until it has answered an edit. */
const PENDING = Symbol();

/** One text field that holds a date (D203), and maybe its time (D210). */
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
  /** The caller's `value` as it was given, when this text was last in step with
   * it. */
  given: unknown;
  /** What made the text and its state what they are. */
  cause: Cause<Reason>;
}

interface Options {
  inputRef: RefObject<HTMLInputElement | null>;
  /** The date from outside, for controlled use; undefined without one. */
  value: string | null | undefined;
  /** The same as the caller wrote it: `null` and `""` are both no date, and a
   * change from one to the other empties a field that cannot be read (D210).
   * Compared with `===`. */
  given?: unknown;
  defaultValue: string | null;
  form: FieldForm;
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
  put: (value: string | null, reason: Reason) => void;
  /** The caller is told of an edit elsewhere: its next `given` is the answer. */
  awaitAnswer: () => void;
  /** Read the text as finished: a two-digit year counts, and a problem shows. */
  settle: (reason: Reason) => void;
  handlers: {
    onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    onBlur: (event: FocusEvent<HTMLInputElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  };
}

/** The text and the date of one input, as NumberInput keeps its own (D178). */
export function useDateEntry(options: Options): DateEntryHandle {
  const { inputRef, value, given, defaultValue, form, disabled } = options;
  const written = form.key;
  const entryOf = (date: string | null, reason: Reason = "set"): DateEntry => ({
    text: date === null ? "" : form.write(date), value: date, unreadable: false, settled: true, finished: true, written, given: PENDING, cause: { reason },
  });

  const [stored, setStored] = useState(() => entryOf(value !== undefined ? value : defaultValue));
  // The text follows the date from outside and the form. Another way to write
  // the same date stays while it is typed.
  let entry = stored;
  if (value !== undefined && value !== entry.value) entry = entryOf(value);
  // Text that cannot be read is null outside already. Another way to write that
  // is the caller's own doing, unless it answers an edit.
  else if (entry.unreadable && entry.given !== PENDING && entry.given !== given) entry = entryOf(null);
  else if (entry.written !== written) entry = entry.unreadable ? { ...entry, written } : entryOf(entry.value && form.fit(entry.value));
  if (entry.given !== given) entry = { ...entry, given };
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

  const read = (text: string, finished: boolean, reason: Reason) => {
    const before = current.current;
    const { problemOf, shownOf = problemOf, onEdit } = latest.current;
    const date = form.read(text, finished);
    const unreadable = date === undefined;
    const problem = problemOf(date ?? null, unreadable);
    const problemBefore = problemOf(before.value, before.unreadable);
    if (finished && !unreadable) set(entryOf(date, reason));
    else {
      set({
        text,
        value: date ?? null,
        unreadable,
        // A problem on show stays until it is solved. A new one waits.
        settled: finished || (before.settled && shownOf(before.value, before.unreadable) !== null && shownOf(date ?? null, unreadable) !== null),
        finished,
        written,
        given: PENDING,
        cause: { reason },
      });
    }
    if ((date ?? null) !== before.value || problem !== problemBefore) onEdit(date ?? null, unreadable);
  };

  const settle = (reason: Reason) => {
    const input = inputRef.current;
    if (input && !current.current.finished) read(input.value, true, reason);
  };

  const readBeforeMount = useRef(read);
  useLayoutEffect(() => {
    // Typed into the server's HTML, or restored by the browser.
    const input = inputRef.current!;
    if (input.value !== input.defaultValue) readBeforeMount.current(input.value, !input.matches(":focus"), "typed");
  }, [inputRef]);

  const latestSettle = useRef(settle);
  useLayoutEffect(() => {
    latestSettle.current = settle;
  });
  useLayoutEffect(() => {
    // Chromium fires no `blur` when a focused field is disabled.
    if (disabled) latestSettle.current("left");
  }, [disabled]);

  return {
    entry,
    now: () => current.current,
    put: (date, reason) => set(entryOf(date, reason)),
    awaitAnswer: () => set({ ...current.current, given: PENDING }),
    settle,
    handlers: {
      onChange: (event) => {
        const input = event.currentTarget;
        // Filled in from outside, as a password manager does: no blur follows.
        read(input.value, !input.matches(":focus"), "typed");
      },
      onBlur: () => settle("left"),
      onKeyDown: (event) => {
        if (event.key !== "Enter" || isComposing(event)) return;
        settle("entered");
        // The caller's own handler may have moved the focus, and so finished it.
        if (current.current.cause.reason === "left") set({ ...current.current, cause: { reason: "entered" } });
      },
    },
  };
}
