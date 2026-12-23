/* No token family and no CSS Module, as CopyButton has none: every visual is
   Button's, which binds its own tokens and draws the focus ring. */
import { useRef } from "react";
import type { ChangeEvent, MouseEvent, Ref, SyntheticEvent } from "react";
import { Button } from "../Button/Button.js";
import type { ButtonProps } from "../Button/Button.js";

export interface FileTriggerProps extends Omit<ButtonProps, "href" | "target" | "rel" | "type" | "ref"> {
  /** File types the picker offers, such as `".csv"`. A hint and not a check: the
   * user can choose another type, so check the file in `onFileSelect`. */
  accept?: string;
  /** On a phone, opens the camera: `"user"` or `"environment"`. */
  capture?: "user" | "environment" | boolean;
  /** Called with the file the user chose. Not called when they cancel. */
  onFileSelect: (file: File) => void;
  /** Forwarded ref to the button. */
  ref?: Ref<HTMLButtonElement>;
}

/** The hidden input is an implementation detail: a row's onClick or a form's
 * onChange around the button must not hear from it. */
const keepInside = (event: SyntheticEvent) => event.stopPropagation();

/** A Button that opens the browser's file picker and hands over the file (D158),
 * for an action such as "Restore a backup". It never submits a form, joins no
 * form's data, shows no file name and announces nothing: the application
 * reports the result. It forgets the file after each choice, so the same one
 * can be chosen again. When the file is one of a form's values, use FileInput
 * in a Field. */
export function FileTrigger({ accept, capture, onFileSelect, onClick, ref, ...rest }: FileTriggerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClick: NonNullable<ButtonProps["onClick"]> = (event) => {
    (onClick as ((e: MouseEvent<HTMLElement>) => void) | undefined)?.(event);
    if (!event.defaultPrevented) inputRef.current?.click();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    keepInside(event);
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) onFileSelect(file);
  };

  return (
    <>
      <Button {...rest} ref={ref as ButtonProps["ref"]} type="button" onClick={handleClick} />
      <input
        ref={inputRef}
        type="file"
        hidden
        // D192: an app's own `input { display: … }` must not show it.
        style={{ display: "none" }}
        accept={accept}
        capture={capture}
        onClick={keepInside}
        onInput={keepInside}
        onChange={handleChange}
      />
    </>
  );
}
