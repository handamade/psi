import { createContext, useContext, useId, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useGroupWiring } from "../Field/useGroupWiring.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import styles from "./radio-group.module.css";

/** What a RadioGroup gives its Radios (D104). */
export interface RadioGroupContextValue {
  name: string;
  value: string | undefined;
  select: (value: string) => void;
  disabled: boolean;
  required: boolean;
  invalid: boolean;
}

export const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

export interface RadioGroupProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "role"> {
  /** `Radio` children. */
  children?: ReactNode;
  /** The radios' shared `name`. Generated when absent. */
  name?: string;
  /** The selected value (controlled). */
  value?: string;
  /** The initially selected value (uncontrolled). A form's reset brings it back
   * and calls `onValueChange` when that changed the choice; without one it goes
   * back to none, which is not reported. Changed in 0.49.0: a reset changed the
   * radios and not the group's own value, and reported nothing. */
  defaultValue?: string;
  /** Called with the value of the radio the user selects, or with
   * `defaultValue` when a form's reset brings it back. */
  onValueChange?: (value: string) => void;
  /** Disables every radio in the group. @default false */
  disabled?: boolean;
  /** Stack the radios, or lay them in a row. @default "vertical" */
  orientation?: "vertical" | "horizontal";
  /** Accessible name when the group stands alone. Inside a Field with a label
   * the Field names it: its label, or the legend of `Field group`. */
  "aria-label"?: string;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** A set of native radios sharing one name (D104). The browser supplies the
 * keyboard: Tab enters on the checked radio, and the arrows move and select.
 * Inside `Field group` the fieldset and legend form and name the group, so
 * this adds no role; standalone it is `role="radiogroup"` and needs
 * `aria-label` or `aria-labelledby`. Inside a Field that is not a group it is a
 * `radiogroup` with the Field's label and message; its `id` stays yours. A
 * required or invalid Field makes every radio `required` and `aria-invalid`.
 *
 * Changed in 0.47.0: a Field that is not a group names and describes it (D191),
 * and its label wins over your `aria-label`. Before, the Field's label named
 * nothing. */
export function RadioGroup({
  children,
  name,
  value,
  defaultValue,
  onValueChange,
  disabled = false,
  orientation = "vertical",
  className,
  ref,
  ...rest
}: RadioGroupProps) {
  const field = useContext(FieldContext);
  const autoName = useId();
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const selected = value !== undefined ? value : uncontrolled;
  const inFieldGroup = field?.group === true;
  // aria-invalid and required stay on the radios, where they already are.
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(rootRef, ref);
  const wiring = useGroupWiring("RadioGroup", rest, () => {
    const radio = (state: string) => rootRef.current?.querySelector<HTMLElement>(`input[type="radio"]${state}:not(:disabled)`);
    (radio(":checked") ?? radio(""))?.focus();
  });

  const select = (next: string) => {
    if (value === undefined) setUncontrolled(next);
    onValueChange?.(next);
  };

  // The browser puts each radio back as it was first drawn, a controlled one too,
  // so the group is drawn again even when its value is the same (D211).
  const [, redraw] = useState(0);
  useFormReset(rootRef, () => {
    redraw((n) => n + 1);
    if (value !== undefined) return;
    setUncontrolled(defaultValue);
    if (defaultValue !== undefined && defaultValue !== uncontrolled) onValueChange?.(defaultValue);
  });

  const cls = [styles.group, orientation === "horizontal" && styles.horizontal, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      {...rest}
      aria-label={wiring["aria-label"]}
      aria-labelledby={wiring["aria-labelledby"]}
      aria-describedby={wiring["aria-describedby"]}
      ref={setRef}
      className={cls}
      role={inFieldGroup ? undefined : "radiogroup"}
      data-psi-radio-group
    >
      <RadioGroupContext.Provider
        value={{
          name: name ?? autoName,
          value: selected,
          select,
          disabled,
          required: field?.required ?? false,
          invalid: field?.invalid ?? false,
        }}
      >
        {children}
      </RadioGroupContext.Provider>
    </div>
  );
}
