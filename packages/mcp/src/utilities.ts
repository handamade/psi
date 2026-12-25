import type { PsiIndex } from "./types.js";

/** One entry of guidance.json's `utilities.families` (D79). */
export interface UtilityFamily {
  /** `psi-gap-*` for a family of classes, or the one class. */
  prefix: string;
  /** What it is for. Absent in an index from before D205. */
  description?: string;
  property: string;
  scale: number[] | null;
  classes: string[];
}

export interface Utility {
  /** `psi-gap-*`, `psi-sr-only`: the id after `utility:`. */
  name: string;
  summary: string;
  /** Every class of the family, without the dot. */
  classes: string[];
  markdown: string;
}

/** D205: the utility classes as entries of their own, one per family, so that
 * a class name or "visually hidden" finds them. Built from `topic:utilities`,
 * which a search cannot see into. */
export function utilitiesOf(index: Pick<PsiIndex, "topics">): Utility[] {
  const roster = index.topics.utilities as { families?: UtilityFamily[] } | undefined;
  return (roster?.families ?? []).map((f) => {
    const what = f.description ?? `Sets ${f.property}.`;
    const list = f.classes.map((c) => `\`${c}\``).join(", ");
    return {
      name: f.prefix,
      summary: `Utility class${f.classes.length > 1 ? "es" : ""}. ${what}`,
      classes: f.classes,
      markdown:
        [
          `# Utility: ${f.prefix}`,
          what,
          `${f.classes.length > 1 ? "Classes" : "Class"}: ${list}`,
          `Sets: ${f.property}`,
          "It is in `@handamade/psi-tokens/utilities.css`, a required import. Utilities are in `@layer psi.utilities`, " +
            "above the components, so on a component's root one beats the component's own value. `topic:utilities` lists them all.",
        ].join("\n\n") + "\n",
    };
  });
}
