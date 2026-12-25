/** One choice in a Combobox (D130). Options are data, not children:
 * filtering needs each option's text. */
export interface ComboboxOption {
  /** What onValueChange reports and a form submits. Each option has its own,
   * also under another heading. */
  value: string;
  /** Shown, filtered on and read aloud. */
  label: string;
  /** An optional second line, joined into the option's accessible name. */
  description?: string;
  /** The heading it stands under (D211). Options with the same one are drawn
   * together, in the order the groups first appear, and options without one come
   * first. The default filter does not read it; a `filter` function may. */
  group?: string;
  /** Reachable by arrow key, never picked (aria-disabled). */
  disabled?: boolean;
}
