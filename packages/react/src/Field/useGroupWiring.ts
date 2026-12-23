import { useContext } from "react";
import { FieldContext } from "./Field.js";
import { useFieldWiring } from "./useFieldWiring.js";
import type { OwnWiring } from "./useFieldWiring.js";

/** The naming props a group and its caller both set. */
export interface OwnGroupWiring extends OwnWiring {
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

export interface GroupWiring extends OwnGroupWiring {
  /** A Field that is not a group wraps it, so the id is the Field's. */
  wired: boolean;
  /** That Field has a label, so the name is the Field's too. */
  named: boolean;
}

/** What a group of choices takes from the Field around it (D191). Internal:
 * RadioGroup and SegmentedControl. A `<label for>` cannot name a `<div>`, so
 * the group points at the label instead; the rest is useFieldWiring's rule for
 * a choice control: the Field's id and message, and in a group Field, where
 * the fieldset holds both, only aria-invalid.
 *
 * The Field's label wins over the caller's name. Without a label, or outside a
 * Field, the caller's name stands. */
export function useGroupWiring(component: string, own: OwnGroupWiring): GroupWiring {
  const field = useContext(FieldContext);
  const wiring = useFieldWiring(component, own, { choice: true });
  const labelId = field?.labelId;
  return {
    ...wiring,
    "aria-label": labelId ? undefined : own["aria-label"],
    "aria-labelledby": labelId ?? own["aria-labelledby"],
    wired: field != null && !field.group,
    named: labelId !== undefined,
  };
}
