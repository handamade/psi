import { useContext, useEffect, useRef } from "react";
import { FieldContext } from "./Field.js";
import { useFieldWiring } from "./useFieldWiring.js";
import type { OwnWiring } from "./useFieldWiring.js";

/** The naming props a group and its caller both set. */
export interface OwnGroupWiring extends OwnWiring {
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

export interface GroupWiring extends OwnGroupWiring {
  /** The Field has a label and is not a group, so the name is the Field's. */
  named: boolean;
}

/** What a group of choices takes from the Field around it (D191). Internal:
 * RadioGroup, SegmentedControl, CheckboxGroup and DateRangePicker. A `<label for>` cannot name a `<div>`, so
 * the group points at the label instead; the message and the state follow
 * useFieldWiring's rule for a choice control: in a group Field, where the
 * fieldset holds the label and the message, only aria-invalid.
 *
 * The id stays the caller's. The Field's id belongs to the one element its
 * `<label for>` can name, which may be an Input beside the group.
 *
 * The Field's label wins over the caller's name. Without a label, or outside a
 * Field, the caller's name stands.
 *
 * `focus` is what a press on that label does (D199), since the browser does
 * nothing for a `<div>`. Leave it out for a part the Field does not label. */
export function useGroupWiring(component: string, own: OwnGroupWiring, focus?: () => void): GroupWiring {
  const field = useContext(FieldContext);
  const wiring = useFieldWiring(component, { ...own, id: undefined }, { choice: true });
  const labelId = field?.labelId;

  const latestFocus = useRef(focus);
  useEffect(() => {
    latestFocus.current = focus;
  });
  const labelled = labelId !== undefined && focus !== undefined;
  const onLabelPress = field?.onLabelPress;
  useEffect(
    () => (labelled ? onLabelPress?.(() => latestFocus.current?.()) : undefined),
    [labelled, onLabelPress],
  );
  return {
    ...wiring,
    id: own.id,
    "aria-label": labelId ? undefined : own["aria-label"],
    "aria-labelledby": labelId ?? own["aria-labelledby"],
    named: labelId !== undefined,
  };
}
