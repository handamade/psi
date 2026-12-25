import type { ComboboxOption } from "./types.js";

/** The options in the order they are drawn (D211): those without a group first,
 * then each group together, in the order the groups first appear. The list as
 * given when none has a group. */
export function inGroupOrder(options: ComboboxOption[]): ComboboxOption[] {
  if (!options.some((option) => option.group)) return options;
  const groups = new Map<string, ComboboxOption[]>([["", []]]);
  for (const option of options) {
    const key = option.group ?? "";
    const group = groups.get(key);
    if (group) group.push(option);
    else groups.set(key, [option]);
  }
  return [...groups.values()].flat();
}

export interface ComboboxSection {
  /** The heading, or "" for the options without one. */
  group: string;
  options: ComboboxOption[];
  /** The place of the section's first option in the whole list. */
  start: number;
}

/** Splits an ordered list at its headings. */
export function sectionsOf(ordered: ComboboxOption[]): ComboboxSection[] {
  const sections: ComboboxSection[] = [];
  ordered.forEach((option, index) => {
    const group = option.group ?? "";
    const last = sections[sections.length - 1];
    if (last?.group === group) last.options.push(option);
    else sections.push({ group, options: [option], start: index });
  });
  return sections;
}
