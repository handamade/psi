import { useContext, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent, InputHTMLAttributes, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useFieldWiring } from "../Field/useFieldWiring.js";
import styles from "./file-input.module.css";

type Size = 24 | 32 | 40 | 48;

export interface FileInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "value" | "defaultValue" | "multiple"> {
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: Size;
  /** Show error styling. Inside a Field, the Field's error also lights this. @default false */
  error?: boolean;
  /** The chosen file, for controlled use: anything with a `name`, or `null` for
   * none. It is what the box shows, and it never puts a file into the native
   * input. `null` clears the native input. Leave it out for uncontrolled use.
   * `required` asks for a file in the native input, so leave `required` out when
   * a saved file is enough. */
  file?: { name: string } | null;
  /** Called with the chosen `File`, or with `null` when the file is gone: the
   * browser emptied the input, or the form was reset. `accept` is only a hint to
   * the picker, and a dropped file can be of any type, so check the file here. With `file`, set it before this returns: a choice
   * that leaves `file` at `null` is refused and the native input emptied. For a
   * check that takes time, set `file` at once, and `null` if the check fails. */
  onFileChange?: (file: File | null) => void;
  /** Visible text of the segment with no file. Part of the control's name; an
   * `aria-label` replaces it, so include these words there. @default "Choose a file" */
  chooseText?: string;
  /** Visible text of the segment with a file. Part of the control's name, as `chooseText` is. @default "Change" */
  changeText?: string;
  /** Shown beside the segment with no file. @default "No file chosen" */
  emptyText?: string;
  /** Forwarded ref to the native `<input type="file">`. */
  ref?: Ref<HTMLInputElement>;
}

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

/** A file field: a bordered box with the caller's words and the chosen file's
 * name, for use inside a Field (D158). A native `<input type="file">` covers the
 * box, so clicking, Enter, Space, dropping one file, `required` and form
 * submission are the browser's. Inside a Field it is wired as Input is. Takes
 * one file. For a button that acts on a file at once, use FileTrigger.
 *
 * Clear it with `file={null}` or a form reset. Setting the native input's value
 * from code fires no event, so the box would keep the old name. */
export function FileInput({
  size,
  error = false,
  file,
  onFileChange,
  chooseText = "Choose a file",
  changeText = "Change",
  emptyText = "No file chosen",
  className,
  style,
  id,
  title = "",
  onChange,
  ref,
  ...rest
}: FileInputProps) {
  const field = useContext(FieldContext);
  const autoId = useId();
  const nameId = `${autoId}name`;
  const invalid = error || (field?.invalid ?? false);

  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputRef.current!, []);

  // The native input's own file.
  const [own, setOwn] = useState<{ name: string } | null>(null);
  const [choices, setChoices] = useState(0);
  const controlled = file !== undefined;
  const shown = controlled ? file : own;

  // The native input exposes its own file's name. Any other name shown, such as
  // a saved file's, reaches a screen reader as the input's description.
  const describedBy = shown && shown.name !== own?.name ? nameId : undefined;
  const wiring = useFieldWiring("FileInput", { ...rest, id }, { describedBy });
  const inputId = wiring.id ?? autoId;

  // A browser may restore a file before React is there to hear of it.
  useEffect(() => {
    setOwn(inputRef.current?.files?.[0] ?? null);
  }, []);

  // Controlled and empty: the native input must be empty too. Checked after each
  // choice, so that a file the app refuses (`file` stays null) goes as well. Not
  // after every render: one between the browser's `input` and `change` events
  // would lose the file before anyone was told of it.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (file !== null || !input?.files?.length) return;
    input.value = "";
    setOwn(null);
  }, [file, choices]);

  const latest = useRef({ shown, onFileChange });
  useLayoutEffect(() => {
    latest.current = { shown, onFileChange };
  });

  // `reset` fires before the form resets, so wait one task. Heard on the
  // document, so the input's form may change, or on the shadow root, which the
  // event does not leave.
  useEffect(() => {
    const input = inputRef.current!;
    const root = input.isConnected ? input.getRootNode() : input.ownerDocument;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onReset = (event: Event) => {
      if (!inputRef.current?.form || event.target !== inputRef.current.form) return;
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (event.defaultPrevented) return;
        const had = latest.current.shown != null;
        setOwn(null);
        if (had) latest.current.onFileChange?.(null);
      });
      timers.add(timer);
    };
    root.addEventListener("reset", onReset, true);
    return () => {
      root.removeEventListener("reset", onReset, true);
      timers.forEach(clearTimeout);
    };
  }, []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    const chosen = event.currentTarget.files?.[0] ?? null;
    setOwn(chosen);
    setChoices((n) => n + 1);
    onFileChange?.(chosen);
  };

  const cls = [styles.box, size === undefined ? styles.sizeDefault : sizeClass[size], invalid && styles.error, className].filter(Boolean).join(" ");

  return (
    <div className={cls} style={style}>
      <label className={styles.segment} htmlFor={inputId}>
        {shown ? changeText : chooseText}
      </label>
      {/* Hidden: the native input exposes its file's name, or is described by this. */}
      <span id={nameId} className={shown ? styles.name : `${styles.name} ${styles.empty}`} aria-hidden="true">
        {shown ? <bdi>{shown.name}</bdi> : emptyText}
      </span>
      <input
        {...rest}
        {...wiring}
        ref={inputRef}
        id={inputId}
        type="file"
        title={title}
        className={styles.native}
        onChange={handleChange}
      />
    </div>
  );
}
