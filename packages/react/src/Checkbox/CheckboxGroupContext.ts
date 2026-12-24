import { createContext } from "react";

/** What a CheckboxGroup gives its Checkboxes (D199). */
export interface CheckboxGroupContextValue {
  name: string | undefined;
  values: string[];
  toggle: (value: string, checked: boolean) => void;
  disabled: boolean;
  /** An option's box, while it is there and can be ticked. Returns its removal. */
  join: (box: HTMLInputElement) => () => void;
}

export const CheckboxGroupContext = createContext<CheckboxGroupContextValue | null>(null);
