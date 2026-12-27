import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Button } from "../Button/Button.js";
import { Field, FieldContext } from "../Field/Field.js";
import { Input } from "../Input/Input.js";
import fieldStyles from "../Field/field.module.css";
import input from "../Input/input.module.css";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { isComposing } from "../internal/isComposing.js";
import type { FieldForm } from "./fieldForm.js";
import { stepTime, timeParts, unitAt } from "./timeText.js";
import type { TimeUnit } from "./timeText.js";
import { useDateEntry } from "./useDateEntry.js";
import styles from "./date-picker.module.css";

interface TimeFieldProps {
  label: string;
  /** `14:03`: always a time, also before there is a date for it. */
  value: string;
  onTime: (time: string) => void;
  /** The app switches this time off (D226): true, or why. */
  off: boolean | string;
  /** Whether the arrow keys may stop at a time. */
  allows: (time: string) => boolean;
  /** The line that says why. */
  reasonId: string | undefined;
  form: FieldForm;
  /** The longest texts: the field is wide enough for them. */
  longest: readonly string[];
  /** Its own field is in order, whatever is drawn. */
  onDone: (own: HTMLInputElement) => void;
}

/** The time of one date, in the panel (D210). It writes and reads as the field
 * outside does, and hands on a time as soon as it is whole. */
function TimeField({ label, value, onTime, off, allows, reasonId, form, longest, onDone }: TimeFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  // `text` is what stands here, which is no time while it is typed. A time that
  // comes from elsewhere replaces it.
  const [stored, setHeld] = useState<{ from: string; text: string | null }>({ from: value, text: value });
  let held = stored;
  if (value !== held.from) {
    held = { from: value, text: value };
    setHeld(held);
  }
  const { entry, now, put, settle, handlers } = useDateEntry({
    inputRef,
    value: held.text,
    defaultValue: null,
    form,
    disabled: false,
    problemOf: (_, unreadable) => (unreadable ? "unreadable" : null),
    onEdit: (time) => {
      setHeld({ from: time ?? value, text: time });
      if (time !== null) onTime(time);
    },
  });

  // The part an arrow key has stepped stays selected in the new text (D226).
  const stepped = useRef<TimeUnit | null>(null);
  useLayoutEffect(() => {
    const [el, unit] = [inputRef.current, stepped.current];
    stepped.current = null;
    const part = el && unit && timeParts(el.value).find((one) => one.unit === unit);
    if (part) el.setSelectionRange(part.start, part.end);
  });
  const step = (el: HTMLInputElement, by: 1 | -1) => {
    const time = form.read(el.value, true);
    if (!time) return false;
    const unit = unitAt(el.value, el.selectionStart ?? 0, el.selectionEnd ?? 0);
    const next = stepTime(time, unit, by, allows) ?? time;
    stepped.current = unit;
    put(next, "typed");
    setHeld({ from: next, text: next });
    if (next !== value) onTime(next);
    return true;
  };

  const field = (
    <Field label={label} labelPosition="top">
      <Input
        ref={inputRef}
        // In no form: it submits nothing, resets with nothing, and Enter sends nothing.
        form=""
        autoComplete="off"
        className={styles.date}
        value={entry.text}
        placeholder={form.placeholder}
        error={(entry.settled && entry.unreadable) || (!entry.unreadable && off !== false)}
        aria-describedby={reasonId}
        onChange={handlers.onChange}
        onBlur={(event) => {
          handlers.onBlur(event);
          // Emptied: the date keeps the time it has.
          if (now().value === null && !now().unreadable) setHeld({ from: value, text: value });
        }}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          if (isComposing(event)) return;
          if (event.key === "Escape") {
            // The panel closes, and what is half typed is not finished by that.
            put(value, "set");
            setHeld({ from: value, text: value });
          }
          const by = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
          if (by !== 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
            if (step(event.currentTarget, by)) event.preventDefault();
          }
          if (event.key !== "Enter") return;
          event.preventDefault();
          settle("entered");
          if (!now().unreadable) onDone(event.currentTarget);
        }}
        data-psi-date-time=""
        data-unreadable={(entry.settled && entry.unreadable) || undefined}
      />
    </Field>
  );
  return (
    <div className={`${input.sizeDefault} ${styles.time}`} data-room={longest.join("\n")}>
      {field}
    </div>
  );
}

interface TimePanelProps {
  fields: readonly Pick<TimeFieldProps, "label" | "value" | "onTime" | "off" | "allows">[];
  form: FieldForm;
  doneLabel: string;
  onDone: () => void;
  /** A time can be off, with a reason (D226). */
  explains: boolean;
  /** It is closed: a new reason is not said. */
  quiet: boolean;
}

/** What stands under the days when a date has a time (D210). */
export function TimePanel({ fields, form, doneLabel, onDone, explains, quiet }: TimePanelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const longest = [form.placeholder, ...["10:58:58", "22:58:58"].map((time) => form.write(form.fit(time)))];
  const done = (own?: HTMLInputElement) => {
    // What cannot be read would be lost with the panel.
    const wrong = [...ref.current!.querySelectorAll<HTMLElement>("[data-unreadable]")].find((other) => other !== own);
    if (wrong) wrong.focus();
    else onDone();
  };
  // Each reason once, in one line under the times (D226).
  const id = useId();
  const reason = [...new Set(fields.map(({ off }) => off).filter((off) => typeof off === "string"))].join(" ");
  const voice = useVoice(undefined);
  const latestVoice = useRef(voice);
  useLayoutEffect(() => {
    latestVoice.current = voice;
  });
  const heard = useRef(reason);
  useEffect(() => {
    if (heard.current === reason) return;
    heard.current = reason;
    if (reason && !quiet) latestVoice.current.say(reason);
  }, [reason, quiet]);
  return (
    // The Field around the picker is not theirs.
    <FieldContext value={null}>
      <div ref={ref} className={styles.times}>
        {fields.map((field) => (
          <TimeField key={field.label} {...field} reasonId={typeof field.off === "string" ? id : undefined} form={form} longest={longest} onDone={done} />
        ))}
        <Button type="button" variant="neutral" className={styles.done} onClick={() => done()} data-psi-date-done="">
          {doneLabel}
        </Button>
        {/* Read by the times it describes, and said once. */}
        {reason && (
          <div className={`${fieldStyles.invalid} ${styles.why}`}>
            <div id={id} className={fieldStyles.message} aria-hidden="true" data-psi-date-time-reason="">
              {reason}
            </div>
          </div>
        )}
        {explains && voice.ownRegion && (
          <span className="psi-sr-only" aria-live="polite" aria-atomic="true">
            {reason}
          </span>
        )}
      </div>
    </FieldContext>
  );
}
