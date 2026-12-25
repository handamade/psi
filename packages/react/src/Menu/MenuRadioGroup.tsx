import { createContext } from "react";
import type { ReactNode, Ref } from "react";

interface MenuRadioGroupContextValue {
  value: string;
  onValueChange: (value: string) => void;
}

/** What a MenuRadioGroup gives its items (D193). */
export const MenuRadioGroupContext = createContext<MenuRadioGroupContextValue | null>(null);

export interface MenuRadioGroupProps {
  /** `MenuRadioItem` children. */
  children: ReactNode;
  /** The value of the ticked item (controlled). A value that no item has ticks
   * none. */
  value: string;
  /** Called with the value of the item the user chooses, before the menu is
   * asked to close. Not called for the value the group already has. */
  onValueChange: (value: string) => void;
  /** What the values are ("Colour mode"). Give it when the menu holds more than
   * this group; alone in its menu, the menu's name says it. */
  "aria-label"?: string;
  /** The id of the element that names the group, such as a `MenuText` above it. */
  "aria-labelledby"?: string;
  /** Forwarded ref to the group element (D208). */
  ref?: Ref<HTMLDivElement>;
}

/** The items of a Menu that pick one value of several (D193): a colour mode, a
 * sort order. The chosen one has a tick, and choosing one closes the menu.
 * Controlled, like Menu. For a setting that should stay in view use
 * `SegmentedControl`, and in a form `Select` or `RadioGroup`. */
export function MenuRadioGroup({ children, value, onValueChange, ref, ...name }: MenuRadioGroupProps) {
  return (
    <div ref={ref} role="group" aria-label={name["aria-label"]} aria-labelledby={name["aria-labelledby"]} data-psi-menu-radio-group="">
      <MenuRadioGroupContext.Provider value={{ value, onValueChange }}>{children}</MenuRadioGroupContext.Provider>
    </div>
  );
}
