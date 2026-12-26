import { useContext, useEffect, useRef, useState } from "react";
import type { SelectHTMLAttributes, Ref, ReactNode } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { useLabelWarning } from "../internal/announcer/useLabelWarning.js";
import { offersChoice, useLoadingOption } from "./useLoadingOption.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useRedrawOnReset } from "../internal/useRedrawOnReset.js";
import { useWords } from "../PsiProvider/words.js";
import styles from "./select.module.css";

type Size = 24 | 32 | 40 | 48;

/**
 * Props for the native `<select>` wrapper. `multiple` is not accepted (D130):
 * a native multi-select is a fixed-height listbox that can't grow, and Psi's
 * `size` is a height, not a row count. Pick several values with `Combobox
 * multiple`; `Select` is for one value from a short fixed list.
 */
export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "multiple"> {
  /** The <option> elements. */
  children?: ReactNode;
  /**
   * Height in px (24 | 32 | 40 | 48). Replaces the native `size` attribute
   * (which sets the visible option-row count on a listbox-style `<select>`)
   * with the design system's control height in pixels. Without it, 32, or 24
   * under data-psi-density="compact" (D174).
   * @default 32
   */
  size?: Size;
  /** Show error styling and set `aria-invalid`. Inside a Field, the Field's
   * error does both. Changed in 0.46.0: it was styling only; to keep the border
   * without the state, pass `aria-invalid={false}`. @default false */
  error?: boolean;
  /** The options are being read (D156). The closed control shows
   * `loadingMessage` while the value's option isn't there yet, or while the
   * value is empty and the list offers nothing to choose; the form still
   * submits the value, and its option is selected when it arrives. A value
   * among the options keeps showing, so on a refetch keep passing the last
   * ones. The control stays enabled. When the read fails, set `loading` to
   * false and give the Field an `error`; a saved value then needs an `<option>`
   * of its own, or the select falls back to its placeholder. A `defaultValue` is
   * held only when `loading` is true on the first render; a `defaultValue`
   * whose option arrives later, with `loading` false at mount, is lost.
   * Changed in 0.47.0: with no `value` and no `defaultValue`, it starts at the
   * first option that can be picked when the empty option is not the first
   * one. It started at the empty one.
   * @default false */
  loading?: boolean;
  /** Shown as an option while loading, and said by the live region. A string,
   * because an `<option>` holds only text. @default "Loading…" */
  loadingMessage?: string;
  /** Said by the live region when loading ends with something to choose and no
   * error. @default "Options loaded" */
  loadedMessage?: string;
  /** When false, the Select has no live region of its own, as with Combobox's
   * and Field's announce. The region speaks only while the select has focus,
   * and is rendered only when `loading` is passed, so pass `loading={false}`
   * rather than leaving it out between reads. It wins over a `PsiProvider`,
   * which otherwise speaks the line (D180).
   * @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Forwarded ref to the underlying `<select>` element. */
  ref?: Ref<HTMLSelectElement>;
}

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

/** Styled native `<select>` with pixel-true heights (24–48) and an error state.
 * One value from a short fixed list; for a list long enough to search, or
 * several values, use Combobox (D130).
 * Inside a Field, id/aria-describedby/aria-invalid/required are wired
 * automatically (D49), and the Field's win over the caller's (D135): set a
 * known id with the Field's `htmlFor`.
 * While its options load, pass `loading` (D156). The `<select>` carries
 * `data-psi-select`, a stable hook for a test or a style of your own (D181).
 *
 * Changed in 0.50.0: a form's reset leaves a Select with `value` as your app has
 * it. The browser put it back and your app was not told. */
export function Select({
  size,
  error = false,
  loading,
  loadingMessage: loadingProp,
  loadedMessage: loadedProp,
  announce,
  className,
  ref,
  children,
  onChange,
  onBlur,
  ...rest
}: SelectProps) {
  const words = useWords("Select");
  const loadingMessage = loadingProp ?? words.loadingMessage ?? "Loading…";
  const loadedMessage = loadedProp ?? words.loadedMessage ?? "Options loaded";
  const field = useContext(FieldContext);
  const wiring = useFieldWiring("Select", rest, { error });
  const invalid = error || (field?.invalid ?? false);
  const busy = loading === true;
  const { selectRef, optionRef, held, handlePick } = useLoadingOption(busy, rest.value, rest.defaultValue);

  const setRef = useMergedRef(selectRef, ref);
  useRedrawOnReset(selectRef);

  // D156: said only to a user who is on the select when loading starts or
  // ends. Anyone arriving later hears its value, "Loading…" or the real one.
  const voice = useVoice(announce);
  const [status, setText] = useState("");
  const setStatus = (text: string) => {
    setText(text);
    voice.say(text);
  };
  const wasBusy = useRef(busy);
  useEffect(() => {
    if (wasBusy.current === busy) return;
    wasBusy.current = busy;
    const select = selectRef.current;
    if (!select?.matches(":focus")) return;
    if (busy) setStatus(loadingMessage);
    else setStatus(!invalid && offersChoice(select) ? loadedMessage : "");
    // The change of `busy` is the trigger; the rest is read as it stands then.
  }, [busy]);

  const hasRegion = loading !== undefined && voice.ownRegion;
  useLabelWarning("Select", selectRef, hasRegion && rest["aria-label"] == null && rest["aria-labelledby"] == null);

  const cls = [
    styles.select,
    size === undefined ? styles.sizeDefault : sizeClass[size],
    invalid && styles.error,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <select
        ref={setRef}
        className={cls}
        {...rest}
        {...wiring}
        data-psi-select=""
        // A controlled select needs no pick handling, and passing the caller's
        // own onChange keeps React's "value without onChange" warning.
        onChange={
          rest.value != null
            ? onChange
            : (event) => {
                onChange?.(event);
                handlePick();
              }
        }
        onBlur={(event) => {
          onBlur?.(event);
          setStatus("");
        }}
      >
        {busy && (
          <option ref={optionRef} value={held} data-psi-select-loading>
            {loadingMessage}
          </option>
        )}
        {children}
      </select>
      {hasRegion && (
        <span className="psi-sr-only" aria-live="polite" aria-atomic="true" data-psi-select-status>
          {status}
        </span>
      )}
    </>
  );
}
