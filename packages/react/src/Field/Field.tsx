import { createContext, useCallback, useContext, useEffect, useId, useRef } from "react";
import type { HTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { FieldStackContext } from "../FieldStack/FieldStackContext.js";
import type { FieldLabelPosition } from "../FieldStack/FieldStackContext.js";
import { AnnouncerContext } from "../internal/announcer/AnnouncerContext.js";
import { spokenText } from "../internal/announcer/spokenText.js";
import { hasLongWord } from "../internal/text/longWord.js";
import { useMessageLine } from "./useMessageLine.js";
import styles from "./field.module.css";

/** Wiring a Field provides to its control (D49): Input, NumberInput, DatePicker, Select, Textarea,
 * FileInput, Combobox, Checkbox and Switch consume it through useFieldWiring, where the
 * Field's values win over the caller's (D135). RadioGroup and SegmentedControl
 * consume it through useGroupWiring (D191), and so does CheckboxGroup (D199). */
export interface FieldContextValue {
  /** Generated (or htmlFor-overridden) id the label points at. */
  id: string;
  /** id of the rendered <label>, when there is one and the Field is not a
   * group. A <label for> names only a labelable element, so a control that is
   * not one (a combobox div, say) names itself with aria-labelledby (D84). */
  labelId?: string;
  /** id of the rendered message line, if any — joins aria-describedby. */
  describedBy?: string;
  /** True when the Field carries an error. */
  invalid: boolean;
  /** Mirrors Field's required prop into the control. */
  required: boolean;
  /** True in group mode (D104): the <fieldset> and <legend> already form and
   * name the group, so a group control such as RadioGroup adds no role. */
  group?: boolean;
  /** Runs `focus` when the label is pressed and it has no control of its own
   * (D199): for a group, which a <label for> cannot name or focus. Returns the
   * way out. */
  onLabelPress?: (focus: () => void) => () => void;
}

export const FieldContext = createContext<FieldContextValue | null>(null);

/** A control's width in px (D125), pixel-true like Dialog's `width`, or
 * `"toolbar"`, the width a control has in a Toolbar (D175). */
export type FieldControlWidth = 80 | 120 | 160 | 240 | 320 | 480 | "toolbar";

export interface FieldProps extends HTMLAttributes<HTMLElement> {
  /** The control this field labels. */
  children?: ReactNode;
  /** Label content; renders a <label> (or <legend> in group mode). */
  label?: ReactNode;
  /** Helper line under the control; replaced by error when error is set. */
  description?: ReactNode;
  /** Error content; when truthy it replaces the description and switches the
   * field (and the control it wraps) into error state. A screen reader is told
   * of it when it appears or changes. Changed in 0.46.0: it renders in a
   * `<div data-psi-field-error>` that is always mounted, no longer in the
   * description's `<p>`; a test that finds the error by its `<p>` finds that
   * element, or the text, instead. Changed in 0.49.0: an error that comes,
   * changes or goes while a mouse press or a tap takes the focus out of a Field
   * shows once that press ends, so a button below does not move away before
   * its click. The control is marked at once, and a keyboard user sees the
   * error at once. Nothing to do in an app. */
  error?: ReactNode;
  /** Renders the required marker and flows `required` to the control. @default false */
  required?: boolean;
  /** With `required`, the label shows this text — "(Required)", say — instead
   * of the asterisk, so the requirement is stated in words and not by a glyph
   * alone (D84). Visible and aria-hidden: the control carries the programmatic
   * signal (`required` / `aria-required`), and a screen reader that heard both
   * would say it twice. Without `required` it renders nothing. */
  requiredText?: string;
  /** Group mode: fieldset/legend wrapping several self-labeled controls
   * (Checkbox/Switch); the message describes the whole group. In the `start`
   * position it renders `<div role="group" aria-labelledby>`, because a
   * fieldset cannot take part in a FieldStack's columns (D115). Changing
   * `labelPosition` on a group Field swaps the fieldset for a div, which
   * remounts the group's controls; set it once rather than toggling it.
   * @default false */
  group?: boolean;
  /** The control's id, in place of the generated one. The control takes it
   * and ignores an id of its own (D135), so set a known id here rather than
   * on the control. */
  htmlFor?: string;
  /** When false, the error line is not a live region: an application that
   * routes every announcement through one announcer of its own sets this and
   * announces field errors itself. The message still describes the control
   * (aria-describedby). Changed in 0.46.0: only the error was ever meant to be
   * spoken, and now only it is; the description is a plain line. Leave it unset under a
   * `PsiProvider` (D180): the line follows the provider's `announce`, and the
   * provider's `onAnnounce` gets each new error.
   * @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Where the label sits (D115): `"top"`, above the control, or `"start"`,
   * beside it on the inline-start side with the message line under the
   * control. Without it, a Field takes its FieldStack's position, or `"top"`.
   * In a toolbar row, use the default `align="center"`: `align="start"`
   * offsets buttons for labels above. */
  labelPosition?: FieldLabelPosition;
  /** The width of the control, in px (D125): 80 | 120 | 160 | 240 | 320 | 480,
   * or `"toolbar"` (D175): the width a control takes in a Toolbar (200px, from
   * `--psi-toolbar-control-width`), for one outside it that should match a
   * filter row.
   * Without it the control fills the Field. It sizes whatever the Field wraps
   * (an Input, a Select, a Textarea with its counter, a `useFieldControl`
   * control) and shrinks it in a narrower column; the label and the message
   * line keep the Field's width. Pick the step from the value you expect: at
   * size 32 an Input fits about 7, 12, 17, 26, 36 and 55 digits, or 9, 14, 20,
   * 32, 44 and 67 characters of text; at size 40, 5, 10, 14, 22, 31 and 48
   * digits (system font; a Select holds 2–3 fewer for its chevron). An
   * ICCID's 20 digits fit 240. Meant for a Field with one control; on a group
   * Field it sizes each direct child: the RadioGroup, or each Checkbox or
   * Switch placed directly in it. In a Toolbar row the Field is as wide as the
   * widest of its label, its control and its message line. */
  controlWidth?: FieldControlWidth;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement | HTMLFieldSetElement>;
}

/** Labeled form-row wrapper: label above, or beside with `labelPosition` (D115), control, one message line below —
 * description normally, error when set (a polite live region unless
 * `announce={false}`; the description is not one) (D175).
 * Auto-wires id/aria-describedby/aria-invalid/required into Input, NumberInput, DatePicker, Select,
 * Textarea, FileInput, Combobox, Checkbox and Switch (D49, D135); the Field's values win over the
 * control's own props (D135). A RadioGroup, a SegmentedControl or a
 * CheckboxGroup takes the label and the message, and keeps its own id (D191).
 *
 * Changed in 0.48.0: a press on the label moves the focus into a RadioGroup or a
 * SegmentedControl, and chooses nothing; before, it did nothing.
 *
 * Overriding `--psi-field-gap` or `--psi-field-label-height` on a narrower
 * scope than the theme root, inside a `Toolbar align="start"` row, also needs
 * `--psi-toolbar-action-offset` set on that same scope, or the row's button
 * keeps the theme-root offset (D92). */
export function Field({
  label,
  description,
  error,
  required = false,
  requiredText,
  group = false,
  htmlFor,
  announce,
  labelPosition,
  controlWidth,
  className,
  children,
  ref,
  ...rest
}: FieldProps) {
  const autoId = useId();
  const id = htmlFor ?? autoId;
  const stack = useContext(FieldStackContext);
  const position: FieldLabelPosition = labelPosition ?? stack?.labelPosition ?? "top";
  const layout = {
    // D135: a hook for Toolbar's control width, as Combobox's data-psi-combobox is.
    "data-psi-field": "",
    "data-label-position": position === "start" ? "start" : undefined,
    "data-in-stack": stack ? stack.labelPosition : undefined,
    "data-control-width": controlWidth,
  };
  const groupAsDiv = group && position === "start";
  const groupLabelId = groupAsDiv && label != null ? `${id}-label` : undefined;
  const invalid = Boolean(error);
  const described = !invalid && description != null && description !== false;
  const errorRef = useRef<HTMLDivElement>(null);
  // While a press takes the focus away, this is still the line from before it.
  const line = useMessageLine(
    invalid ? { kind: "error", node: error } : described ? { kind: "description", node: description } : { kind: "none" },
    `${id}-message`,
    errorRef,
  );
  const showsError = line.kind === "error";
  // One id, on whichever line shows.
  const messageId = line.kind === "none" ? undefined : `${id}-message`;
  const labelId = label != null && !group ? `${id}-label` : undefined;

  // D180: the line on screen is the live region, so a provider switches it off
  // and hears of it, and does not say it a second time from another element.
  const announcer = useContext(AnnouncerContext);
  const live = announce ?? announcer?.speaks ?? true;
  const lastError = useRef<string>(undefined);
  useEffect(() => {
    if (!announcer || !errorRef.current) return;
    const text = showsError ? spokenText(errorRef.current) : "";
    const isNew = lastError.current !== undefined && lastError.current !== text && text !== "";
    lastError.current = text;
    if (isNew && announce === undefined) announcer.report(text, { politeness: "polite" });
  });

  // D199: the groups the label names, in the order they mounted.
  const groups = useRef(new Set<() => void>());
  const onLabelPress = useCallback((focus: () => void) => {
    groups.current.add(focus);
    return () => void groups.current.delete(focus);
  }, []);
  const handleLabelClick = (event: MouseEvent<HTMLLabelElement>) => {
    const pressed = event.currentTarget;
    const target = event.target as Element;
    // The browser focuses a control the label is `for`, and leaves a link or a
    // button in the label to itself. So does this.
    if (event.defaultPrevented || pressed.control || !pressed.contains(target)) return;
    const own = target.closest("a[href], button, input, select, textarea, summary, [tabindex]");
    if (own && own !== pressed && pressed.contains(own)) return;
    // Nor does it move the focus after a drag that selected the label's text.
    const selection = pressed.ownerDocument.getSelection();
    if (selection && !selection.isCollapsed && selection.getRangeAt(0).intersectsNode(pressed)) return;
    const [first] = groups.current;
    first?.();
  };

  const cls = [styles.field, showsError && styles.invalid, className].filter(Boolean).join(" ");

  const labelContent =
    label != null ? (
      <>
        {label}
        {required &&
          (requiredText !== undefined ? (
            <span aria-hidden="true" className={styles.requiredText}>
              {" "}
              {requiredText}
            </span>
          ) : (
            <span aria-hidden="true" className={styles.marker}>
              {" *"}
            </span>
          ))}
      </>
    ) : null;

  // D176: only then may any letter end a line. See .label in the CSS.
  const longWord = (node: ReactNode) => (hasLongWord(node) ? "" : undefined);
  const labelLongWord = longWord(label);

  const body = (
    <>
      {labelContent != null &&
        (group ? (
          groupAsDiv ? (
            <div id={groupLabelId} className={styles.label} data-long-word={labelLongWord}>
              {labelContent}
            </div>
          ) : (
            <legend className={styles.label} data-long-word={labelLongWord}>{labelContent}</legend>
          )
        ) : (
          <label id={labelId} className={styles.label} data-long-word={labelLongWord} htmlFor={id} onClick={handleLabelClick}>
            {labelContent}
          </label>
        ))}
      <FieldContext.Provider value={{ id, labelId, describedBy: messageId, invalid, required, group, onLabelPress }}>
        {children}
      </FieldContext.Provider>
      {line.kind === "description" && (
        <p id={messageId} className={styles.message} data-long-word={longWord(line.node)}>
          {line.node}
        </p>
      )}
      {/* D175: mounted before there is an error, so its first one is heard. */}
      <div
        id={showsError ? messageId : undefined}
        className={styles.message}
        data-long-word={showsError ? longWord(line.node) : undefined}
        ref={errorRef}
        aria-live={live ? "polite" : undefined}
        aria-atomic={live ? true : undefined}
        data-psi-field-error
      >
        {showsError ? line.node : null}
      </div>
    </>
  );

  if (groupAsDiv) {
    return (
      <div
        ref={ref as Ref<HTMLDivElement>}
        role="group"
        aria-labelledby={groupLabelId}
        aria-describedby={messageId}
        className={cls}
        {...rest}
        {...layout}
      >
        {body}
      </div>
    );
  }

  return group ? (
    <fieldset
      ref={ref as Ref<HTMLFieldSetElement>}
      className={cls}
      aria-describedby={messageId}
      {...rest}
      {...layout}
    >
      {body}
    </fieldset>
  ) : (
    <div ref={ref as Ref<HTMLDivElement>} className={cls} {...rest} {...layout}>
      {body}
    </div>
  );
}
