import { useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { FieldContext } from "../Field/Field.js";
import { useGroupWiring } from "../Field/useGroupWiring.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { ChipGroupContext } from "./ChipGroupContext.js";
import styles from "./chip.module.css";

interface ChipGroupBaseProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "role"> {
  /** `Chip` children, each with a `value`. One without keeps its own state. */
  children?: ReactNode;
  /** Every chip's height, unless a chip sets its own. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: 24 | 32 | 40 | 48;
  /** Disables every chip in the group. @default false */
  disabled?: boolean;
  /** What the chips filter by: "Status". Needed when the group stands alone;
   * inside a Field with a label the Field names it. */
  "aria-label"?: string;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

interface ChipGroupSingleProps extends ChipGroupBaseProps {
  /** Several chips can be on. Without it, one or none. @default false */
  multiple?: false;
  /** The chosen value (controlled); `null` for none. With `multiple`, a list of
   * them. */
  value?: string | null;
  /** The value chosen at first (uncontrolled). With `multiple`, a list. */
  defaultValue?: string | null;
  /** Called with the new value after each press; `null` when the chosen chip was
   * pressed again. With `multiple`, with the whole list: a new value goes at the
   * end, and one no chip shows is kept. */
  onValueChange?: (value: string | null) => void;
}

interface ChipGroupMultipleProps extends ChipGroupBaseProps {
  multiple: true;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
}

export type ChipGroupProps = ChipGroupSingleProps | ChipGroupMultipleProps;

const listOf = (value: string | string[] | null | undefined): string[] =>
  value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];

/** Quick filters in a row that wraps (D206): one `Chip` can be on, or several
 * with `multiple`, or none. Pressing a chip that is on turns it off. Each chip is
 * its own tab stop. The values are for filtering at once and are not submitted
 * with a form. For one of two to four views use `SegmentedControl`, for answers
 * in a form `CheckboxGroup` or `RadioGroup`, and for a long list `Combobox
 * multiple`. */
export function ChipGroup(props: ChipGroupProps) {
  const {
    children,
    multiple = false,
    value,
    defaultValue,
    onValueChange,
    size,
    disabled = false,
    className,
    ref,
    ...rest
  } = props;
  const field = useContext(FieldContext);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(rootRef, ref);
  const [uncontrolled, setUncontrolled] = useState(() => listOf(defaultValue));
  const values = value === undefined ? uncontrolled : listOf(value);
  const wiring = useGroupWiring("ChipGroup", rest, () =>
    rootRef.current?.querySelector<HTMLElement>("[data-psi-chip]:not(:disabled)")?.focus(),
  );

  // Two chips may be pressed before the group renders again (CheckboxGroup).
  const latest = useRef(values);
  const [, render] = useState(0);
  useLayoutEffect(() => {
    latest.current = values;
  });

  const toggle = (chip: string) => {
    const was = latest.current;
    const others = multiple ? was.filter((v) => v !== chip) : [];
    const next = was.includes(chip) ? others : [...others, chip];
    latest.current = next;
    render((n) => n + 1);
    if (value === undefined) setUncontrolled(next);
    // The two shapes of props differ in this callback only.
    if (multiple) (onValueChange as ChipGroupMultipleProps["onValueChange"])?.(next);
    else (onValueChange as ChipGroupSingleProps["onValueChange"])?.(next[0] ?? null);
  };

  // The Field's label and message are the group's, not each chip's.
  const chipField = useMemo(() => field && { ...field, group: true }, [field]);

  return (
    <div
      data-psi-chip-group=""
      {...rest}
      aria-label={wiring["aria-label"]}
      aria-labelledby={wiring["aria-labelledby"]}
      aria-describedby={wiring["aria-describedby"]}
      ref={setRef}
      role={field?.group ? undefined : "group"}
      className={[styles.group, className].filter(Boolean).join(" ")}
    >
      <FieldContext.Provider value={chipField}>
        <ChipGroupContext.Provider value={{ values, toggle, disabled, size }}>{children}</ChipGroupContext.Provider>
      </FieldContext.Provider>
    </div>
  );
}
