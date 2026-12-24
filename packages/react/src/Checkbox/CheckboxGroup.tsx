import { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useGroupWiring } from "../Field/useGroupWiring.js";
import { useFormReset } from "../internal/useFormReset.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { CheckboxGroupContext } from "./CheckboxGroupContext.js";
import styles from "./checkbox.module.css";

export interface CheckboxGroupProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "role"> {
  /** `Checkbox` children. One with a `value` is an option of the group; one
   * without keeps its own state, such as a "Select all" above the options. */
  children?: ReactNode;
  /** The boxes' shared `name`: a form submits one entry per ticked box. */
  name?: string;
  /** The ticked values (controlled). */
  value?: string[];
  /** The values ticked at first (uncontrolled), and after a form reset. */
  defaultValue?: string[];
  /** Called with every ticked value after each change. A new one goes at the
   * end, and a value no box shows is kept. */
  onValueChange?: (value: string[]) => void;
  /** Disables every box in the group. @default false */
  disabled?: boolean;
  /** Stack the boxes, or lay them in a row. @default "vertical" */
  orientation?: "vertical" | "horizontal";
  /** Accessible name when the group stands alone. Inside a Field with a label
   * the Field names it: its label, or the legend of `Field group`. */
  "aria-label"?: string;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** The browser's own localised words for "select one of these", read from a
 * detached radio, so a required group needs no translatable prop. */
function chooseOneMessage(): string {
  const probe = document.createElement("input");
  probe.type = "radio";
  probe.name = "psi";
  probe.required = true;
  return probe.validationMessage || "Please select one of these options.";
}

/** Several choices from one list (D199): `Checkbox`es whose ticked values are
 * one `string[]`, as a `RadioGroup`'s chosen one is a string. Each box is its
 * own tab stop, as native checkboxes are.
 *
 * Inside `Field group` the fieldset and legend form and name the group, so this
 * adds no role; elsewhere it is `role="group"`, named by the Field's label or by
 * `aria-label`. A Field's error marks every box. A required Field asks for at
 * least one: a native submit is stopped with the browser's own message. No role
 * tells a screen reader that a group is required, so say it in words: the
 * Field's `requiredText` is hidden from it, its `description` is not. */
export function CheckboxGroup({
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
}: CheckboxGroupProps) {
  const field = useContext(FieldContext);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(rootRef, ref);
  const [uncontrolled, setUncontrolled] = useState<string[]>(defaultValue ?? []);
  const values = value ?? uncontrolled;
  const wiring = useGroupWiring("CheckboxGroup", rest, () =>
    rootRef.current?.querySelector<HTMLElement>('input[type="checkbox"]:not(:disabled)')?.focus(),
  );

  // Two boxes may change before the group renders again, so each change starts
  // from the last. The render after it brings back what the owner made of them.
  const latest = useRef(values);
  const [, render] = useState(0);
  useLayoutEffect(() => {
    latest.current = values;
  });

  const toggle = (option: string, checked: boolean) => {
    const others = latest.current.filter((v) => v !== option);
    const next = checked ? [...others, option] : others;
    latest.current = next;
    render((n) => n + 1);
    if (value === undefined) setUncontrolled(next);
    onValueChange?.(next);
  };

  // `required` on a checkbox means that this box must be ticked, so the group
  // asks through one box's validity instead, and only takes back its own words.
  // A box may come, go or be disabled without a render of the group.
  const options = useRef(new Set<HTMLInputElement>());
  const asking = useRef<HTMLInputElement | null>(null);
  const needsOne = useRef(false);
  const ask = useCallback(() => {
    const boxes = rootRef.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:not(:disabled)') ?? [];
    const box = needsOne.current ? ([...boxes].find((b) => options.current.has(b)) ?? null) : null;
    if (asking.current === box) return;
    asking.current?.setCustomValidity("");
    box?.setCustomValidity(chooseOneMessage());
    asking.current = box;
  }, []);
  const join = useCallback(
    (box: HTMLInputElement) => {
      options.current.add(box);
      ask();
      return () => {
        options.current.delete(box);
        ask();
      };
    },
    [ask],
  );
  useLayoutEffect(() => {
    needsOne.current = (field?.required ?? false) && values.length === 0;
    ask();
  });

  // The browser puts each box back as it was first drawn. A new list draws them
  // again, a controlled group's as well.
  useFormReset(rootRef, () => {
    const next = [...(defaultValue ?? [])];
    setUncontrolled(next);
    if (value !== undefined) return;
    if (next.length !== values.length || next.some((v) => !values.includes(v))) onValueChange?.(next);
  });

  // The label, the message and `required` are the group's. The boxes take the
  // error, as in a group Field.
  const boxField = useMemo(() => field && { ...field, group: true }, [field]);

  const cls = [styles.group, orientation === "horizontal" && styles.horizontal, className].filter(Boolean).join(" ");

  return (
    <div
      {...rest}
      aria-label={wiring["aria-label"]}
      aria-labelledby={wiring["aria-labelledby"]}
      aria-describedby={wiring["aria-describedby"]}
      ref={setRef}
      className={cls}
      role={field?.group ? undefined : "group"}
      data-psi-checkbox-group=""
    >
      <FieldContext.Provider value={boxField}>
        <CheckboxGroupContext.Provider value={{ name, values, toggle, disabled, join }}>{children}</CheckboxGroupContext.Provider>
      </FieldContext.Provider>
    </div>
  );
}
