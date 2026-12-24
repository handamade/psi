import { useContext, useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, Ref, TextareaHTMLAttributes } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useWords } from "../PsiProvider/words.js";
import { useGrowFallback } from "./useGrowFallback.js";
import styles from "./textarea.module.css";

type Size = 24 | 32 | 40 | 48;

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Visible rows, which are its height. With `maxRows`, the least it has. @default 3 */
  rows?: number;
  /** Grow with the text, from `rows` up to this many rows, and scroll past them
   * (D199). `Infinity` has no limit. A `height` of your own
   * stops it. While it grows there is no drag handle.
   * Unset: it keeps its `rows`, and the reader may drag it taller. */
  maxRows?: number;
  /** The text and padding of a control this many px high, to match the fields
   * beside it; the height is still `rows`. Without it, 32, or 24 under
   * data-psi-density="compact". Changed in 0.48.0: it had no sizes, and in
   * compact density was as at 32; pass `size={32}` to keep that. @default 32 */
  size?: Size;
  /** Native minimum length, reported by constraint validation. */
  minLength?: number;
  /** Maximum length, enforced by the browser while typing; a longer paste is
   * cut without a word, unless `softLimit`. With it, the counter shows
   * `{length} / {maxLength}` unless `showCounter={false}`. */
  maxLength?: number;
  /** Let the text run past `maxLength` instead of cutting it (D175). The counter
   * turns to the error colour and says by how much, and a screen reader is told
   * so when typing pauses, from 90% of the limit on. The browser no longer
   * enforces the limit and the textarea is not marked invalid: check the length
   * when the form is submitted, and set the Field's `error`. @default false */
  softLimit?: boolean;
  /** Show error styling and set `aria-invalid`. Inside a Field, the Field's
   * error does both. Changed in 0.46.0: it was styling only; to keep the border
   * without the state, pass `aria-invalid={false}`. @default false */
  error?: boolean;
  /** With `maxLength`, show the `{length} / {maxLength}` counter under the
   * control. It is not a live region; it describes the textarea. With
   * `softLimit`, false also leaves out the announcement. @default true */
  showCounter?: boolean;
  /** What a screen reader reads for the counter (D175): a function, so that
   * a language can order the words and form the plural. It is given a length
   * past the limit only with `softLimit`.
   * @default "12 / 280 characters", and "3 characters over the limit of 280" */
  counterLabel?: (length: number, maxLength: number) => string;
  /** When false, `softLimit` has no live region of its own, for an application
   * that routes every announcement through one announcer, as with Field's
   * `announce`. It wins over a `PsiProvider`, which otherwise speaks the line
   * (D180). @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Forwarded ref to the underlying `<textarea>` element. */
  ref?: Ref<HTMLTextAreaElement>;
}

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

const defaultCounterLabel = (length: number, maxLength: number) => {
  const over = length - maxLength;
  if (over <= 0) return `${length} / ${maxLength} characters`;
  return `${over} ${over === 1 ? "character" : "characters"} over the limit of ${maxLength}`;
};

/** The share of the limit from which softLimit speaks, and how long typing
 * must pause first: a count on every keystroke is noise. */
const SPEAK_FROM = 0.9;
const SPEAK_AFTER_MS = 1000;

/** Multi-line text input (D104): the Input recipe on a native `<textarea>`.
 * Inside a Field, id/aria-describedby/aria-invalid/required are wired as for
 * Input (D49), and the Field's win over the caller's (D135). `minLength`
 * and `maxLength` are the native attributes. With
 * `maxLength`, a counter under the control shows the length; it is not a
 * live region (a count spoken on every keystroke is noise) and joins
 * aria-describedby, so it is read with the field on focus. It follows the text
 * back when the form resets. `softLimit` lets the text run over the limit.
 * `maxRows` lets it grow with its text.
 * Changed in 0.47.0: in a nested theme it keeps the page's font, as every other
 * field does, and `--psi-textarea-font` may name another family (D195). */
export function Textarea({
  rows = 3,
  maxRows,
  size,
  error = false,
  showCounter = true,
  maxLength,
  softLimit = false,
  counterLabel,
  announce,
  className,
  style,
  onChange,
  ref,
  ...rest
}: TextareaProps) {
  const field = useContext(FieldContext);
  const words = useWords("Textarea");
  const counterId = `${useId()}-counter`;
  const invalid = error || (field?.invalid ?? false);
  const controlled = rest.value !== undefined;
  const [typed, setTyped] = useState(() => String(rest.defaultValue ?? "").length);
  const length = controlled ? String(rest.value ?? "").length : typed;
  const counter = maxLength !== undefined && showCounter;
  const over = counter && length > maxLength;
  const label = counter ? (counterLabel ?? words.counterLabel ?? defaultCounterLabel)(length, maxLength) : "";

  const wiring = useFieldWiring("Textarea", rest, { describedBy: counter ? counterId : undefined, error });

  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const setRef = useMergedRef(innerRef, ref);

  // D199: the browser grows it, with field-sizing. This is for one that cannot.
  const grows = maxRows !== undefined;
  const fit = useGrowFallback(innerRef, grows);
  const growStyle = grows
    ? ({ ...style, "--_psi-textarea-rows": rows, "--_psi-textarea-max-rows": Number.isFinite(maxRows) ? maxRows : undefined } as CSSProperties)
    : style;

  // D175: spoken only after the user has typed, so a page that loads with a
  // long text says nothing.
  const voice = useVoice(announce);
  const speaks = counter && softLimit && voice.speaks;
  const edited = useRef(false);
  const [spoken, setSpoken] = useState("");
  const next = speaks && length >= maxLength * SPEAK_FROM ? label : "";
  useEffect(() => {
    if (!edited.current) return;
    const timer = setTimeout(() => {
      setSpoken(next);
      if (next !== spoken) voice.say(next);
    }, SPEAK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [next]);

  useFormReset(innerRef, () => {
    edited.current = false;
    setSpoken("");
    voice.say("");
    setTyped(innerRef.current?.value.length ?? 0);
    fit();
  });

  const cls = [styles.textarea, size === undefined ? styles.sizeDefault : sizeClass[size], grows && styles.grow, invalid && styles.error, className].filter(Boolean).join(" ");

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    edited.current = true;
    if (!controlled) setTyped(event.target.value.length);
    onChange?.(event);
    fit();
  };

  const control = (
    <textarea
      ref={setRef}
      className={cls}
      style={growStyle}
      rows={rows}
      maxLength={softLimit ? undefined : maxLength}
      {...rest}
      {...wiring}
      onChange={handleChange}
    />
  );

  if (!counter) return control;
  return (
    <div className={styles.wrap}>
      {control}
      <div
        id={counterId}
        className={over ? `${styles.counter} ${styles.over}` : styles.counter}
        data-over={over || undefined}
        data-psi-textarea-counter
      >
        <span aria-hidden="true">
          {length} / {maxLength}
        </span>
        <span className="psi-sr-only">{label}</span>
      </div>
      {speaks && voice.ownRegion && (
        <div className="psi-sr-only" aria-live="polite" aria-atomic="true" data-psi-textarea-status>
          {spoken}
        </div>
      )}
    </div>
  );
}
