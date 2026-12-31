import { useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FocusEvent, InputHTMLAttributes, KeyboardEvent, MouseEvent, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { useLabelWarning } from "../internal/announcer/useLabelWarning.js";
import { Tag } from "../Tag/Tag.js";
import { TagDismissTabIndexContext } from "../Tag/dismissTabIndex.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import { useAnchoredPopup } from "../internal/popup/useAnchoredPopup.js";
import { passKeyToCaller } from "../internal/popup/useEscapeToDismiss.js";
import { useLastOpen } from "../internal/popup/useLastOpen.js";
import { useAnchorName, usePopupPlacement } from "../internal/popup/usePopupPlacement.js";
import { useActiveOption } from "../internal/listbox/useActiveOption.js";
import { defaultFilter } from "./filter.js";
import { inGroupOrder, sectionsOf } from "./groups.js";
import { OptionsInView } from "./OptionsInView.js";
import type { OptionsInViewHandle } from "./OptionsInView.js";
import { letterWidths, widestOf } from "./widest.js";
import type { ComboboxOption } from "./types.js";
import { isComposing } from "../internal/isComposing.js";
import { useFocusRelay } from "../internal/useFocusRelay.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useWords } from "../PsiProvider/words.js";
import styles from "./combobox.module.css";
import popup from "../internal/popup/popup.module.css";

export type { ComboboxOption } from "./types.js";

/** Decides whether an option stays in the list for the text typed (D130). */
export type ComboboxFilter = (option: ComboboxOption, text: string) => boolean;

/** Why the text changed (D211): "typed", the user edited it, emptying it
 * included; "picked", an option was picked; "reverted", an unfinished edit was
 * given up by Escape, Enter, leaving, or turning the field off; "cleared", the
 * clear button, or Escape on the text with `multiple`; "set", the value or its
 * label changed from outside, or the form was reset. */
export type ComboboxInputChangeReason = "typed" | "picked" | "reverted" | "cleared" | "set";

/** What a line of the live region is about (D226): how many options are left, a
 * read in flight, no match for the text, or nothing to choose from. */
export type ComboboxAnnouncementKind = "results" | "loading" | "no-match" | "no-options";

/** What `renderOption` is told about an option (D226). */
export interface ComboboxOptionState {
  /** It is picked. */
  selected: boolean;
  /** The arrow keys or the pointer are on it. */
  highlighted: boolean;
  /** It cannot be picked. */
  disabled: boolean;
}

type InputAttributes = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange" | "size" | "form" | "type" | "multiple" | "children" | "role" | "list" | "name" | "required" | "disabled" | "readOnly" | "placeholder"
>;

interface ComboboxBaseProps extends InputAttributes {
  /** The choices, as data: each option's label is what the filter reads. */
  options: ComboboxOption[];
  /** The default (undefined) is a "contains" match on the label that ignores
   * case and accents. A function replaces it. `false` hands the list to the
   * caller: every option given is shown, and nothing is filtered.
   * @default "contains", case- and accent-blind */
  filter?: ComboboxFilter | false;
  /** Draws an option in place of its label and description (D226), such as a
   * flag, a name and a code. The check mark, the highlight and the row stay
   * Psi's. The words stay the option's own: `label` is typed, filtered and shown
   * in the field, and `label` and `description` are read aloud, so put there what
   * must be heard. Return `null` for an option that needs no drawing. A colour of
   * your own stays when the option is switched off, so set it only without
   * `disabled`. Nothing in it can be pressed by itself. For data the option does not hold, look it up by
   * `option.value`. */
  renderOption?: (option: ComboboxOption, state: ComboboxOptionState) => ReactNode;
  /** For a list of more than about 500 options (D226): draws only those in view, so
   * that the list opens and answers to each letter at once. Typing, the keys and picking
   * work as they do without it, and a screen reader still counts the whole list. An option
   * is one line, or two when any of them has a `description`; what does not fit ends in
   * "…". The list is as wide as its longest text, whatever is in view. Give everything
   * that `renderOption` draws the same height: the highest one sets it for all. Options with a
   * `group` are all drawn, as without it. Leave it out for a shorter list.
   * @default false */
  manyOptions?: boolean;
  /** The text in the input, controlled. Pair with onInputChange. */
  inputValue?: string;
  /** Called with the text whenever it changes, and why: "typed", "picked",
   * "reverted", "cleared" or "set". A caller that reads options as the user types
   * listens here, and reads by the text only for "typed": the label of a picked
   * option is no search. It is not called when the text stays as it is, such as
   * for a label typed in full and then picked: `onValueChange` reports the pick.
   * Changed in 0.49.0: the reason is new; before, only the
   * text was passed. */
  onInputChange?: (text: string, reason: ComboboxInputChangeReason) => void;
  /** Highlight the first option on typing, and again when the highlighted one
   * leaves the list, so that Enter picks it. With `false` only the user moves the
   * highlight, with the arrow keys or the pointer. It stays on its option while a
   * new list holds it, and typing clears it. In an open list Enter with nothing
   * highlighted picks nothing and does not submit: in single-select it closes the
   * list and settles the text, as leaving the field does; with `multiple` it does
   * nothing. @default true */
  autoHighlight?: boolean;
  /** A press on the text opens the list, as the chevron does (D226). A press in
   * an open list only moves the caret, and a press on the field's label opens
   * nothing. Without it the list opens on typing, the arrow keys and the
   * chevron. @default false */
  openOnPress?: boolean;
  /** A read is in flight: the listbox is aria-busy, and the loading line shows
   * while there is no option to show (D159). Keep passing the last options; they
   * stay on screen, with no line and nothing spoken until the read ends.
   * Changed in 0.43.0: the loading line shows only while no option does; before,
   * it also showed above the options on screen. Use moreMessage for a line beside
   * them. @default false */
  loading?: boolean;
  /** A line after the listbox, for a cut-off caller-owned list ("Showing 50
   * of 812. Keep typing to narrow it."). */
  moreMessage?: ReactNode;
  /** Show error styling and set `aria-invalid`. Inside a Field, the Field's
   * error does both. Changed in 0.46.0: an explicit `aria-invalid` is kept while
   * the Field is valid; it was dropped. @default false */
  error?: boolean;
  /** Disabling an open Combobox closes its list. Changed in 0.47.0: it stays
   * closed when enabled again and `onOpenChange(false)` is called; before, the
   * list came back by itself and nothing was reported. Changed in 0.49.0: a form
   * no longer submits its value, as with every disabled control; use `readOnly`
   * for a value that is fixed and submitted. @default false */
  disabled?: boolean;
  /** Shows the value and does not let it change: the list does not open, and
   * there is no clear button and no remove button on a Tag. The text can be
   * focused, selected and copied, a Tag's too, and a form still submits the
   * value. Making an open Combobox read-only closes its list, as `disabled` does.
   * Changed in 0.49.0: it stopped only typing; before, the list, the clear button
   * and the remove buttons still changed the value. @default false */
  readOnly?: boolean;
  placeholder?: string;
  /** The `id` of the form it belongs to, when it stands outside that form.
   * Changed in 0.49.0: its value was not submitted there. */
  form?: string;
  /** Writes hidden inputs, one per value, so a native form submits the
   * values rather than the text. `form.elements` finds those, a list of them for
   * several values, and `focus()` on one goes to the visible input. Do not bind the Combobox by its name, as
   * `register` of React Hook Form does: it would read the text. Pass `value` and
   * `onValueChange`. Changed in 0.48.0: `focus()` on a hidden input did nothing, and
   * `multiple` with nothing picked had none; it has a disabled one, which is
   * not submitted. */
  name?: string;
  /** Sets the input's custom validity while the value is empty, so native
   * validation and :invalid work. Inside a Field, the Field's required also
   * sets this. Changed in 0.46.0: `required={false}` no longer undoes a
   * required Field, as on every other control. @default false */
  required?: boolean;
  /** Adds a button that empties the value and the text. @default false */
  clearable?: boolean;
  /** The clear button's name. @default "Clear" */
  clearLabel?: string;
  /** The chevron button's name. @default "Show options" */
  toggleLabel?: string;
  /** Each Tag's remove button, in multi-select. @default (label) => `Remove ${label}` */
  removeLabel?: (label: string) => string;
  /** The status line when the typed text matches nothing. Changed in 0.43.0: an
   * empty list with no typed text says noOptionsMessage instead, which falls back
   * to this message when you set it. @default "No matches" */
  emptyMessage?: ReactNode;
  /** The status line when there is nothing to choose from and nothing was typed
   * (D159). @default emptyMessage when you set it, else "No options" */
  noOptionsMessage?: ReactNode;
  /** The status line while loading with no option to show. @default "Loading…" */
  loadingMessage?: ReactNode;
  /** What the live region says after filtering. @default "1 result" / "N results" */
  resultsLabel?: (count: number) => string;
  /** When false, the Combobox has no live region of its own: an application
   * that routes every announcement through one announcer sets this and
   * speaks the lines that onAnnounce hands it, as with Field's announce. The
   * status lines still show and still describe the input (aria-describedby).
   * It wins over a `PsiProvider`, which otherwise speaks the line (D180).
   * @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Called with each line the live region speaks: the result count, loading, no
   * match, no options (D159). It runs when the kind of line or the count changes,
   * and never for silence. Pair it with `announce={false}`, or each line is
   * spoken twice. `kind` says which line it is: `"results"`, `"loading"`,
   * `"no-match"` or `"no-options"`. `moreMessage` is not among them: say it
   * yourself at `"results"`.
   * Changed in 0.50.0: `kind` is new. A function passed by its name that has a
   * second parameter of its own gets the kind there, so wrap it. */
  onAnnounce?: (message: ReactNode, kind: ComboboxAnnouncementKind) => void;
  /** The list's open state, controlled (D134). Leave it unset and the list
   * opens and closes by itself. Set it and the list shows exactly while it
   * is true (and the Combobox is neither disabled nor read-only): typing, the arrow keys and
   * the chevron then ask to open through onOpenChange, and a pick, Esc, Tab,
   * blur and an outside press ask to close, but nothing changes until the
   * new `open` arrives. Hold it false while a caller-owned read has failed,
   * and drop the requests made meanwhile: a stored `true` would open the
   * list by itself the moment the hold ends. */
  open?: boolean;
  /** Called when the list opens or closes, or, with `open` set, when it asks
   * to, and with `false` when it is disabled or made read-only while open. Never called
   * for a change made through `open`. */
  onOpenChange?: (open: boolean) => void;
  /** Goes on the root element. */
  className?: string;
  /** Forwarded ref to the `<input>`. */
  ref?: Ref<HTMLInputElement>;
}

export interface ComboboxSingleProps extends ComboboxBaseProps {
  /** Pick several values, shown as Tags. @default false */
  multiple?: false;
  /** The picked option's value, controlled; null for none. The text follows it.
   * Changed in 0.50.0: a value that you empty while the user is typing leaves the
   * text alone; it was erased. */
  value?: string | null;
  /** The picked option's value, uncontrolled. Changed in 0.49.0: a form's reset
   * brings it back and calls `onValueChange`; before, a reset changed nothing. */
  defaultValue?: string | null;
  /** Called with the picked value, or null when the text is emptied. Changed in
   * 0.48.0: it was `onChange`; rename the prop, the value is the same (D208). */
  onValueChange?: (value: string | null) => void;
  /** The first edit of a picked option's label drops the value (D226):
   * `onValueChange(null)`, so that no form submits a value the text no longer
   * shows. Giving the edit up brings back the label and the value, with
   * `onValueChange` again: Escape, Enter with nothing highlighted, leaving the
   * field, and turning it off. Text that is emptied and left stays empty. Without
   * it the value stays until another is picked. @default false */
  clearOnEdit?: boolean;
  /** The old name of `onValueChange`. It still works, with a warning in
   * development; with both, only `onValueChange` is called.
   * @deprecated Use `onValueChange`. */
  onChange?: (value: string | null) => void;
  /** The picked value's label, for a value the options don't hold: a preset
   * value past the first page of a server-read list, or a list not loaded
   * yet (D134). The options win when they hold the value. A new valueLabel
   * belongs to the value picked when it arrives, and the text follows it
   * unless the user is editing. With `multiple`, use `valueLabels`. */
  valueLabel?: string;
  /** Multi-select only (D191). */
  valueLabels?: never;
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact".
   * Changed in 0.47.0: it was 32 there too; pass `size={32}` to keep it (D196).
   * `data-size` on the root reads 32 without `size` in both. @default 32 */
  size?: 24 | 32 | 40 | 48;
}

export interface ComboboxMultipleProps extends ComboboxBaseProps {
  multiple: true;
  /** The picked values, controlled. */
  value?: string[];
  /** The picked values, uncontrolled. Changed in 0.49.0: a form's reset brings
   * them back and calls `onValueChange`; before, a reset changed nothing. */
  defaultValue?: string[];
  /** With `multiple`, called with every picked value. */
  onValueChange?: (values: string[]) => void;
  /** The old name of `onValueChange`. It still works, with a warning in
   * development; with both, only `onValueChange` is called.
   * @deprecated Use `onValueChange`. */
  onChange?: (values: string[]) => void;
  /** Single-select only (D226): typing changes none of the picked values. */
  clearOnEdit?: never;
  /** Single-select only (D134); here it is `valueLabels`. */
  valueLabel?: never;
  /** The picked values' labels, by value, for values the options don't hold:
   * preset values past the first page of a server-read list, or a list not
   * loaded yet (D191). The options win when they hold a value, and a value
   * that neither names shows as itself. A label may arrive or change later. */
  valueLabels?: Record<string, string>;
  /** Height in px; the control grows from it as Tags wrap. Without it, 32, or
   * 24 under data-psi-density="compact", where a Tag is 20px. Changed in 0.47.0:
   * it was 32 there too; pass `size={32}` to keep it (D196). 24 is no value here,
   * because outside compact a 24px Tag does not fit in it. @default 32 */
  size?: 32 | 40 | 48;
}

/** Single-select by default; `multiple` switches value and onValueChange to
 * arrays (a discriminated union). */
export type ComboboxProps = ComboboxSingleProps | ComboboxMultipleProps;

const sizeClass: Record<24 | 32 | 40 | 48, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

const defaultRemoveLabel = (label: string) => `Remove ${label}`;
/** The provider's word; null is one, and shows nothing. */
const wordOr = (word: ReactNode, english: ReactNode) => (word === undefined ? english : word);

const defaultResultsLabel = (count: number) => (count === 1 ? "1 result" : `${count} results`);

/** The browser's own localised "fill out this field" message, read from a
 * detached required input, so `required` needs no new translatable prop. */
function requiredMessage(): string {
  if (typeof document === "undefined") return "Required";
  const probe = document.createElement("input");
  probe.required = true;
  return probe.validationMessage || "Please fill out this field.";
}

const toValues = (value: string | string[] | null | undefined): string[] =>
  Array.isArray(value) ? value : value == null ? [] : [value];

/** Keep the control's focus where it is: pressing an option, a button or
 * the popup's scrollbar must not blur the input (D130). On mousedown, not
 * pointerdown: mousedown's default action is what moves focus, and a
 * cancelled pointerdown suppresses the compatibility mouse events without
 * holding focus (and, in user-event, the click as well). */
function keepFocus(event: MouseEvent) {
  event.preventDefault();
}

/** Search a list and pick one value, or several (D130). Focus stays in the
 * input; `aria-activedescendant` names the highlighted option. The popup is
 * a manual popover on the top layer, placed under the control and at least
 * as wide as it; it closes on an outside pointerdown, Esc, Tab and blur.
 * The list opens and closes by itself; `open` and `onOpenChange` let a
 * caller hold it (D134). In single-select, Esc restores the picked label and
 * Enter or blur settle edited text (D134). Inside a Field, the id, label,
 * description, invalid and required wiring are taken automatically, as
 * Select takes them (D49), and the Field's win over the caller's.
 * Changed in 0.46.0: that includes the `id`; inside a Field, set a known id with
 * the Field's `htmlFor`, not on the Combobox (D175).
 * Changed in 0.51.0: the list grows from the field, and in Chromium it is still
 * drawn for 200ms after it closed (D231). `--psi-popup-open-scale: 1` leaves only
 * the fade. */
export function Combobox(props: ComboboxProps) {
  const words = useWords("Combobox");
  const {
    options,
    filter,
    inputValue: inputValueProp,
    onInputChange,
    renderOption: drawOption,
    autoHighlight = true,
    openOnPress = false,
    manyOptions = false,
    clearOnEdit = false,
    loading = false,
    moreMessage,
    error = false,
    disabled = false,
    readOnly = false,
    placeholder,
    name,
    required: requiredProp,
    clearable = false,
    clearLabel = words.clearLabel ?? "Clear",
    toggleLabel = words.toggleLabel ?? "Show options",
    removeLabel = words.removeLabel ?? defaultRemoveLabel,
    emptyMessage: emptyMessageProp,
    // An explicit null is the caller's silence, not unset.
    noOptionsMessage = emptyMessageProp === undefined ? wordOr(words.noOptionsMessage, wordOr(words.emptyMessage, "No options")) : emptyMessageProp,
    loadingMessage = wordOr(words.loadingMessage, "Loading…"),
    resultsLabel = words.resultsLabel ?? defaultResultsLabel,
    announce,
    onAnnounce,
    open: openProp,
    onOpenChange,
    valueLabel,
    valueLabels,
    className,
    style,
    ref,
    multiple: multipleProp,
    value: valueProp,
    defaultValue: defaultValueProp,
    onValueChange: onValueChangeProp,
    onChange: onChangeProp,
    size: sizeProp,
    onKeyDown: onKeyDownProp,
    onBlur: onBlurProp,
    ...rest
  } = props;
  const emptyMessage = emptyMessageProp === undefined ? wordOr(words.emptyMessage, "No matches") : emptyMessageProp;
  const multiple = multipleProp === true;
  /** The value cannot be changed, nor the list opened. */
  const off = disabled || readOnly;

  const field = useContext(FieldContext);
  const invalid = error || (field?.invalid ?? false);
  // Not from the wiring: the input takes aria-required and a custom validity,
  // because the native attribute would read the text and not the value (D130).
  const required = (field?.required ?? false) || (requiredProp ?? false);

  const uid = useId().replace(/:/g, "");
  const listboxId = `psi-combobox-${uid}-listbox`;
  const optionId = (index: number) => `psi-combobox-${uid}-option-${index}`;
  /** A heading's id, from the place of its first option. */
  const headingId = (start: number) => `psi-combobox-${uid}-group-${start}`;
  const statusId = `psi-combobox-${uid}-status`;
  const moreId = `psi-combobox-${uid}-more`;
  const anchorName = `--psi-combobox-${uid}`;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const relayFocus = useFocusRelay(inputRef);
  const popupRef = useRef<HTMLDivElement | null>(null);

  // ── The value: controlled or not, one string or several ──
  const isControlled = valueProp !== undefined;
  const [uncontrolled, setUncontrolled] = useState<string[]>(() => toValues(defaultValueProp));
  const values = isControlled ? toValues(valueProp) : uncontrolled;

  // D208: `onChange` is the old name.
  const oldName = onChangeProp !== undefined;
  const bothNames = oldName && onValueChangeProp !== undefined;
  useEffect(() => {
    if (!oldName || process.env.NODE_ENV === "production") return;
    console.warn(
      "Psi Combobox: `onChange` is now `onValueChange` (0.48.0). Rename the prop; it is called with the same value." +
        (bothNames ? " With both, only `onValueChange` is called." : ""),
    );
  }, [oldName, bothNames]);
  const onValueChange = onValueChangeProp ?? onChangeProp;

  // The union keeps value and onValueChange in step for callers; inside, one
  // string[] carries both shapes, and multiple says which one to report.
  const commit = (next: string[]) => {
    if (!isControlled) setUncontrolled(next);
    if (multiple) (onValueChange as ((values: string[]) => void) | undefined)?.(next);
    else (onValueChange as ((value: string | null) => void) | undefined)?.(next[0] ?? null);
  };

  // A picked value keeps its label when a caller-owned list no longer holds
  // the option (filter={false}): remember every label seen.
  // D134: a new valueLabel is the label of the value picked when it
  // arrives, stored before the options so that the options win; passing the
  // same string again stores nothing, so it never leaks onto a later pick.
  const labelCache = useRef(new Map<string, string>());
  const lastValueLabel = useRef<string | undefined>(undefined);
  if (!multiple && valueLabel !== lastValueLabel.current) {
    lastValueLabel.current = valueLabel;
    if (valueLabel !== undefined && values[0] !== undefined) labelCache.current.set(values[0], valueLabel);
  }
  // D191: the same for a map, entry by entry. Only a string that is new for its
  // value is stored, so a map rebuilt on every render never undoes a label the
  // options gave.
  const lastValueLabels = useRef(new Map<string, string>());
  if (multiple && valueLabels) {
    for (const [value, label] of Object.entries(valueLabels)) {
      if (lastValueLabels.current.get(value) === label) continue;
      lastValueLabels.current.set(value, label);
      labelCache.current.set(value, label);
    }
  }
  for (const option of options) labelCache.current.set(option.value, option.label);
  const labelOf = (value: string) => labelCache.current.get(value) ?? value;

  // ── The text ──
  // The shown label: what the input shows when nobody is typing (D134).
  const singleLabel = !multiple && values[0] !== undefined ? labelOf(values[0]) : "";
  const [textState, setTextState] = useState(singleLabel);
  const text = inputValueProp ?? textState;
  const writeText = (next: string, reason: ComboboxInputChangeReason) => {
    if (inputValueProp === undefined) setTextState(next);
    if (next !== text) onInputChange?.(next, reason);
  };
  // D226: the user is in the middle of an edit, and the value it took away.
  const typing = useRef(false);
  const held = useRef<string | null>(null);
  /** The label an unfinished edit goes back to. */
  const restLabel = () => (held.current === null ? singleLabel : labelOf(held.current));
  /** Single-select text that is being edited (D134). */
  const isEdited = () => !multiple && (held.current !== null || text !== singleLabel);
  /** Nothing is left to give up. */
  const endEdit = () => {
    typing.current = false;
    held.current = null;
  };
  /** Give an edit up: the label comes back, and the value that went with it. */
  const revert = () => {
    const [label, value] = [restLabel(), held.current];
    endEdit();
    // Also when the value still stands: an app that answers late has not drawn the
    // `null` yet.
    if (value !== null) commit([value]);
    writeText(label, "reverted");
  };

  // A single-select's text follows its value when the value changes: a pick,
  // a clear, or a controlled value set from outside. It also follows the
  // shown label when that changes under unedited text: a valueLabel or an
  // options page that arrives after the value (D134).
  const valueKey = values.join("\u0000");
  const lastValueKey = useRef(valueKey);
  const lastLabel = useRef(singleLabel);
  // D191: a disabled input gets no blur, and a read-only one settles nothing on
  // it, so an unfinished single-select edit is cancelled when it turns off: the
  // shown label comes back, and the value stands.
  const wasOff = useRef(off);
  // Opening by key or chevron shows the whole list; typing filters (plan).
  const [filtering, setFiltering] = useState(false);
  useEffect(() => {
    const previousKey = lastValueKey.current;
    const previousLabel = lastLabel.current;
    const turnedOff = off && !wasOff.current;
    lastValueKey.current = valueKey;
    lastLabel.current = singleLabel;
    wasOff.current = off;
    if (multiple) return;
    // D226: a value that goes while the text is typed leaves the text. Any other
    // one from outside ends the edit.
    if (valueKey !== previousKey && valueKey !== "") endEdit();
    if (valueKey !== previousKey && typing.current && text !== previousLabel) {
      if (turnedOff) revert();
    } else if (valueKey !== previousKey || (singleLabel !== previousLabel && text === previousLabel)) writeText(singleLabel, "set");
    else if (turnedOff) revert();
    if (turnedOff) setFiltering(false);
    // writeText is recreated each render; the value, its label and `off` are the triggers.
  }, [valueKey, singleLabel, multiple, off]);

  // ── The list ──
  // D134: controlled by `open` when it's set; otherwise our own state. Every
  // open and close goes through requestOpen, which reports it.
  const [openState, setOpenState] = useState(false);
  const asked = openProp ?? openState;
  const open = asked && !off;
  const requestOpen = (next: boolean) => {
    if (next === open) return;
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };
  // D191: turning an open list off closes it for good and says so, once. A
  // caller that holds `open` is asked to close it.
  const wasOpen = useRef(open);
  useEffect(() => {
    const showed = wasOpen.current;
    wasOpen.current = open;
    if (!showed || !off || !asked) return;
    setOpenState(false);
    onOpenChange?.(false);
    // `open` going false is the trigger; the rest is read as it stands then.
  }, [open, off]);
  // Two options of one value are one to the highlight, and under two headings
  // React does not warn of it.
  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || warned.current) return;
    const seen = new Set<string>();
    const twice = options.find((option) => seen.size === seen.add(option.value).size);
    if (!twice) return;
    warned.current = true;
    console.warn(`Psi Combobox: two options have the value "${twice.value}". Give each option its own, also in another group.`);
  }, [options]);
  // Every index below is a place in this order, the one drawn (D211).
  const ordered = useMemo(() => inGroupOrder(options), [options]);
  const visible = useMemo(() => {
    if (filter === false || !filtering) return ordered;
    const fn = filter ?? defaultFilter;
    return ordered.filter((option) => fn(option, text));
  }, [ordered, filter, filtering, text]);
  const sections = useMemo(() => sectionsOf(visible), [visible]);
  // D226: only the options in view. A heading has another height, so not with groups.
  // By the whole list, or the listbox would be another element while the user types.
  const inGroups = useMemo(() => manyOptions && options.some((option) => option.group), [manyOptions, options]);
  const inView = manyOptions && !inGroups;
  const warnedOfGroups = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !inGroups || warnedOfGroups.current) return;
    warnedOfGroups.current = true;
    console.warn("Psi Combobox: `manyOptions` does nothing for options with a `group`, so all of them are drawn. Leave one of the two out.");
  }, [inGroups]);
  const inViewRef = useRef<OptionsInViewHandle | null>(null);
  const ownDrawing = drawOption !== undefined;
  /** An option has two lines. By the whole list, so that no height changes while the
   * user scrolls or types. */
  const twoLines = useMemo(() => inView && !ownDrawing && options.some((option) => option.description), [inView, ownDrawing, options]);
  /** The options that set the list's width, whatever is in view. */
  const [widest, setWidest] = useState<{ labels: ComboboxOption[]; descriptions: ComboboxOption[]; drawn: ComboboxOption[] } | null>(null);
  const widestFrom = useRef<unknown[]>([]);
  // Once the list opens: the letters are measured in its font. Before the first paint.
  useLayoutEffect(() => {
    if (!open || !inView || (widestFrom.current[0] === options && widestFrom.current[1] === ownDrawing)) return;
    widestFrom.current = [options, ownDrawing];
    const widthOf = letterWidths(popupRef.current!);
    setWidest(
      ownDrawing
        ? // Only the app's drawing knows its own width, so a few are drawn for it.
          { labels: [], descriptions: [], drawn: widestOf(options, ({ label, description }) => label + (description ?? ""), widthOf, 4) }
        : {
            labels: widestOf(options, (option) => option.label, widthOf, 12),
            descriptions: widestOf(options, (option) => option.description, widthOf, 12),
            drawn: [],
          },
    );
  }, [open, inView, ownDrawing, options]);

  const active = useActiveOption(visible, { auto: autoHighlight });
  const activeIndex = active.active === null ? -1 : visible.findIndex((o) => o.value === active.active);

  const close = () => requestOpen(false);
  /** Open the list unfiltered. "picked-first" / "picked-last": highlight the
   * picked option, else the first / last (Down / Up). "picked": the picked
   * option, else nothing (the chevron). "none": nothing (Alt + Down). */
  const openWith = (highlight: "picked-first" | "picked-last" | "picked" | "none") => {
    if (off) return;
    setFiltering(false);
    requestOpen(true);
    if (highlight === "none") {
      active.clear();
      return;
    }
    const picked = options.find((o) => values.includes(o.value));
    if (picked) active.setActive(picked.value);
    else if (highlight === "picked") active.clear();
    else if (highlight === "picked-first") active.setActive(ordered[0]?.value ?? null);
    else active.setActive(ordered[ordered.length - 1]?.value ?? null);
  };

  // close() reads open, openProp and onOpenChange; nothing else changes it.
  const dismiss = useCallback(() => close(), [open, openProp, onOpenChange]);
  // Shown before it is placed: the fallback measures it.
  useAnchorName({ popoverRef: popupRef, anchorRef: rootRef, anchorName });
  const popupProps = useAnchoredPopup({ popoverRef: popupRef, anchorRef: rootRef, open, mode: "manual", onDismiss: dismiss });
  usePopupPlacement({ popoverRef: popupRef, anchorRef: rootRef, open, placement: "bottom-start", matchWidth: true });

  // Keep the highlighted option in view as it moves.
  const pointed = useRef(false);
  const showed = useRef(false);
  useEffect(() => {
    const opens = !showed.current;
    showed.current = open;
    if (!open) return;
    if (inView) {
      pointed.current = false;
      // It draws at once, which an effect cannot; and still before the browser paints.
      queueMicrotask(() => inViewRef.current?.show(activeIndex, opens));
      return;
    }
    if (activeIndex < 0) return;
    // A group's first option brings the heading along (D211). Not under a
    // pointer: the list would move, and the press land on the heading.
    if (!pointed.current) document.getElementById(headingId(activeIndex))?.scrollIntoView?.({ block: "nearest" });
    pointed.current = false;
    document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: "nearest" });
    // The ids are derived from uid, which is stable.
  }, [open, activeIndex, inView]);

  // ── Picking ──
  const pick = (option: ComboboxOption) => {
    // Off: a press can still land on a list that is fading out.
    if (option.disabled || off) return;
    endEdit();
    setFiltering(false);
    if (multiple) {
      const next = values.includes(option.value)
        ? values.filter((v) => v !== option.value)
        : [...values, option.value];
      commit(next);
      active.setActive(option.value);
      writeText("", "picked");
    } else {
      commit([option.value]);
      writeText(option.label, "picked");
      close();
    }
  };

  // A list that fades out keeps the rows it had (D231), and they ask as of now.
  const pickRef = useLatestRef(pick);

  const removeValue = (value: string) => {
    commit(values.filter((v) => v !== value));
    inputRef.current?.focus();
  };

  /** Leave an edit: emptied text clears the value; other edited text goes
   * back to the shown label. Blur does this, and Enter with nothing
   * highlighted (D134). */
  const settle = () => {
    if (text === "") {
      endEdit();
      if (values.length > 0) commit([]);
    } else if (isEdited()) revert();
    else endEdit();
    setFiltering(false);
  };

  const clearAll = () => {
    endEdit();
    commit([]);
    writeText("", "cleared");
    setFiltering(false);
    inputRef.current?.focus();
  };

  // D211: the starting value comes back, and an unfinished edit goes. The app
  // keeps a value it controls, and hears of the reset on its form.
  useFormReset(inputRef, () => {
    endEdit();
    const next = isControlled ? values : toValues(defaultValueProp);
    if (next.length !== values.length || next.some((value, i) => value !== values[i])) commit(next);
    writeText(multiple || next[0] === undefined ? "" : labelOf(next[0]), "set");
    setFiltering(false);
    active.clear();
    close();
  });

  // ── required: custom validity from the value, not the text ──
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.setCustomValidity(required && values.length === 0 ? requiredMessage() : "");
  }, [required, values.length]);

  // ── Keyboard ──
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!passKeyToCaller(event, onKeyDownProp)) return;
    // Every key is the browser's, and Escape and Enter the page's.
    if (readOnly) return;
    // It chooses a word there, and no option.
    if (isComposing(event)) return;
    const { key, altKey } = event;

    if (key === "ArrowDown") {
      event.preventDefault();
      if (!open) openWith(altKey ? "none" : "picked-first");
      else if (!altKey) active.move(1);
      return;
    }
    if (key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        if (!altKey) openWith("picked-last");
      } else if (altKey) close();
      else active.move(-1);
      return;
    }
    if ((key === "PageDown" || key === "PageUp") && open) {
      event.preventDefault();
      active.page(key === "PageDown" ? 1 : -1);
      return;
    }
    if (key === "Enter") {
      if (open) {
        // The key belongs to the list while it's open: never submit.
        event.preventDefault();
        const option = activeIndex >= 0 ? visible[activeIndex] : undefined;
        if (option) pick(option);
        else if (!multiple) {
          // D134: nothing highlighted settles the text, as leaving does.
          settle();
          close();
        }
      } else if (isEdited()) {
        // D134: edited text never submits an old value.
        event.preventDefault();
        settle();
      }
      return;
    }
    if (key === "Escape") {
      if (multiple) {
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        } else if (text !== "") {
          event.preventDefault();
          event.stopPropagation();
          writeText("", "cleared");
          setFiltering(false);
        }
      } else if (open || isEdited()) {
        // D134: Esc cancels the edit. It restores the shown label and never
        // clears a value; unedited and closed, it reaches a parent Dialog.
        event.preventDefault();
        event.stopPropagation();
        if (open) close();
        if (isEdited()) {
          revert();
          setFiltering(false);
        }
      }
      return;
    }
    if (key === "Tab") {
      if (open) close();
      return;
    }
    if (key === "Backspace" && multiple && text === "" && values.length > 0) {
      event.preventDefault();
      commit(values.slice(0, -1));
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    typing.current = true;
    writeText(event.target.value, "typed");
    if (clearOnEdit && !multiple && values[0] !== undefined) {
      held.current = values[0];
      commit([]);
    }
    setFiltering(true);
    active.follow();
    if (!open && !off) requestOpen(true);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const leave = () => {
      close();
      if (!multiple && !readOnly) settle();
    };
    // A value that comes back is there for a handler that saves or checks (D226).
    const first = held.current !== null;
    if (first) leave();
    onBlurProp?.(event);
    if (!first) leave();
  };

  // A pointerdown anywhere on the control that isn't the input keeps focus
  // in the input, and moves it there if it wasn't.
  const handleRootMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (popupRef.current?.contains(event.target as Node)) return;
    // Not on `click`: a <label> sends the input one too (D226).
    if (openOnPress && !open && event.button === 0 && !(event.target as Element).closest("button, [data-psi-tag]")) openWith("picked");
    if (event.target === inputRef.current || disabled) return;
    // Read-only, a Tag's text can be selected.
    if (readOnly && (event.target as Element).closest("[data-psi-tag]")) return;
    event.preventDefault();
    inputRef.current?.focus();
  };

  const setInputRef = useMergedRef(inputRef, ref);

  const count = visible.length;
  const empty = count === 0;
  // D159: a picked label in a list opened by the chevron is not typed text.
  const typed = text.trim() !== "" && (multiple || isEdited());
  const showStatus = empty;
  // The lines outside the listbox describe the input while they show (a
  // hidden element still lends its text when named, so name it only then).
  const wiring = useFieldWiring("Combobox", rest, {
    error,
    describedBy: [open && showStatus && statusId, open && moreMessage && moreId].filter(Boolean).join(" "),
  });
  const statusKind: ComboboxAnnouncementKind = loading ? "loading" : typed ? "no-match" : "no-options";
  const statusMessage = loading ? loadingMessage : typed ? emptyMessage : noOptionsMessage;
  // A read with options on screen is silent until it ends.
  const spoken = !open ? "" : empty ? statusKind : loading ? "" : `results:${count}`;
  const announcement = spoken === "" ? "" : empty ? statusMessage : resultsLabel(count);
  const voice = useVoice(announce);
  const lastSpoken = useRef("");
  useEffect(() => {
    if (spoken === lastSpoken.current) return;
    lastSpoken.current = spoken;
    if (spoken !== "" && announcement != null && announcement !== "") onAnnounce?.(announcement, empty ? statusKind : "results");
    // Keyed on the kind and the count: a message or a callback may be new on
    // every render.
  }, [spoken]);
  // The provider says what a live region here would: each new text (D180). A
  // node cannot be compared, so there it is each new kind or count.
  useEffect(() => voice.say(announcement), [typeof announcement === "string" ? announcement : spoken]);
  useLabelWarning("Combobox", rootRef, rest["aria-label"] == null && rest["aria-labelledby"] == null);
  // D134: expanded only while a listbox shows; a status line alone isn't one.
  const expanded = open && !empty;
  const listboxName = field?.labelId
    ? { "aria-labelledby": field.labelId }
    : rest["aria-labelledby"]
      ? { "aria-labelledby": rest["aria-labelledby"] }
      : rest["aria-label"]
        ? { "aria-label": rest["aria-label"] }
        : {};
  const hasValue = values.length > 0 || text !== "";

  const cls = [
    styles.combobox,
    sizeProp === undefined ? styles.sizeDefault : sizeClass[sizeProp],
    multiple && styles.multiple,
    invalid && styles.error,
    disabled && styles.disabled,
    readOnly && styles.readOnly,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const listboxProps = {
    id: listboxId,
    role: "listbox",
    className: styles.listbox,
    "aria-multiselectable": multiple || undefined,
    "aria-busy": loading || undefined,
    hidden: empty || undefined,
    ...listboxName,
  };

  const renderOption = (option: ComboboxOption, index: number) => {
    const selected = values.includes(option.value);
    const drawn = drawOption?.(option, { selected, highlighted: index === activeIndex, disabled: option.disabled ?? false });
    // What is drawn has no part in the name (D226).
    const own = drawn !== undefined && drawn !== null && drawn !== false;
    // One line in the room of two stands in its middle.
    const centred = own || (twoLines && !option.description);
    return (
      <div
        key={inView ? `option ${option.value}` : option.value}
        id={optionId(index)}
        role="option"
        className={centred ? `${styles.option} ${styles.drawn}` : styles.option}
        aria-label={own ? [option.label, option.description].filter(Boolean).join(" ") : undefined}
        aria-selected={selected}
        aria-disabled={option.disabled || undefined}
        aria-setsize={inView ? count : undefined}
        aria-posinset={inView ? index + 1 : undefined}
        data-highlighted={index === activeIndex || undefined}
        onPointerMove={() => {
          if (active.active === option.value) return;
          pointed.current = true;
          active.setActive(option.value);
        }}
        onClick={() => {
          pickRef.current(option);
          inputRef.current?.focus();
        }}
      >
        <span className={styles.check} aria-hidden="true">
          {selected && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </span>
        {own ? (
          <div className={styles.drawing}>{drawn}</div>
        ) : (
          <span className={styles.optionText}>
            <span data-psi-combobox-option-label>{option.label}</span>
            {option.description && (
              <span className={styles.description}> {option.description}</span>
            )}
          </span>
        )}
      </div>
    );
  };

  const inPopup = useLastOpen(
    open,
    <>
      {showStatus && (
        <div id={statusId} className={styles.status} data-psi-combobox-status>
          {statusMessage}
        </div>
      )}
      {inView ? (
        <OptionsInView
          {...listboxProps}
          handle={inViewRef}
          options={visible}
          active={activeIndex}
          twoLines={twoLines}
          ownDrawing={ownDrawing}
          draw={renderOption}
        />
      ) : (
        <div {...listboxProps}>
          {sections.map(({ group, options: grouped, start }) => {
            const drawn = grouped.map((option, i) => renderOption(option, start + i));
            if (group === "") return drawn;
            return (
              <div key={group} role="group" aria-labelledby={headingId(start)}>
                {/* Presentational: a listbox holds options and groups. */}
                <div id={headingId(start)} role="presentation" className={styles.groupHeading} data-psi-combobox-group>
                  {group}
                </div>
                {drawn}
              </div>
            );
          })}
        </div>
      )}
      {inView && widest && (
        // It has no height, and holds the list's width. The words are no text of the
        // page, or a test that looks for one of them would find two.
        <div className={`${styles.option} ${styles.widest}`} aria-hidden="true" data-psi-combobox-widest>
          <span className={styles.check} />
          <span className={styles.optionText}>
            {widest.labels.map((option) => <span key={option.value} data-text={option.label} />)}
            {widest.descriptions.map((option) => <span key={`second ${option.value}`} className={styles.description} data-text={option.description} />)}
            {widest.drawn.map((option) => (
              <span key={option.value}>{drawOption?.(option, { selected: false, highlighted: false, disabled: option.disabled ?? false }) || option.label}</span>
            ))}
          </span>
        </div>
      )}
      {moreMessage && (
        <div id={moreId} className={styles.status} data-psi-combobox-more>
          {moreMessage}
        </div>
      )}
    </>,
  );

  return (
    <div
      ref={rootRef}
      className={cls}
      style={style}
      data-psi-combobox
      data-size={sizeProp ?? 32}
      onMouseDown={handleRootMouseDown}
    >
      <div className={styles.values} data-psi-combobox-tags={multiple || undefined}>
        {multiple && (
          // The Combobox is one Tab stop, so its remove buttons are none (D130).
          <TagDismissTabIndexContext.Provider value={-1}>
            {values.map((value) => (
              <Tag
                key={value}
                variant="neutral"
                subtle
                className={styles.tag}
                onDismiss={off ? undefined : () => removeValue(value)}
                dismissLabel={removeLabel(labelOf(value))}
              >
                {labelOf(value)}
              </Tag>
            ))}
          </TagDismissTabIndexContext.Provider>
        )}
        <input
          {...rest}
          ref={setInputRef}
          id={wiring.id ?? `psi-combobox-${uid}`}
          type="text"
          role="combobox"
          className={styles.input}
          value={text}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listboxId}
          aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          aria-invalid={wiring["aria-invalid"]}
          aria-required={required || undefined}
          aria-describedby={wiring["aria-describedby"]}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        />
      </div>
      <div className={styles.actions}>
        {clearable && hasValue && !off && (
          <button
            type="button"
            tabIndex={-1}
            className={styles.button}
            aria-label={clearLabel}
            onMouseDown={keepFocus}
            onClick={clearAll}
            data-psi-combobox-clear
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          className={[styles.button, styles.toggle].join(" ")}
          aria-label={toggleLabel}
          aria-expanded={expanded}
          aria-controls={listboxId}
          data-open={open || undefined}
          disabled={off}
          onMouseDown={keepFocus}
          onClick={() => {
            if (open) close();
            else openWith("picked");
            inputRef.current?.focus();
          }}
          data-psi-combobox-toggle
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      </div>
      {name !== undefined &&
        (multiple && values.length > 0 ? (
          values.map((value) => (
            <input ref={relayFocus} key={value} type="hidden" name={name} form={rest.form} disabled={disabled} value={value} />
          ))
        ) : (
          // With nothing picked, multiple submits nothing, but a form still
          // finds the field by its name (D199).
          <input ref={relayFocus} type="hidden" name={name} form={rest.form} disabled={multiple || disabled} value={values[0] ?? ""} />
        ))}
      <div
        ref={popupRef}
        {...popupProps}
        className={`${popup.popup} ${styles.popup}`}
        data-psi-combobox-popup
        onMouseDown={keepFocus}
      >
        {inPopup}
      </div>
      {voice.ownRegion && (
        <div className="psi-sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>
      )}
    </div>
  );
}
