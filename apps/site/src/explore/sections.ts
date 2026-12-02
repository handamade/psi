import { componentPages } from "@handamade/psi-docs";
import { expandSpecimen, type Grid } from "@handamade/psi-docs/specimen";
import { getExport } from "@handamade/psi-docs/node";

import { specimens } from "./registry";
import type { Options } from "./state";

export interface Section {
  slug: string;
  title: string;
  /** What the text filter searches: every export on the docs page. */
  names: string;
  /** "variant × size, 34 specimens". */
  summary: string;
  hydrate: boolean;
  grid: Grid;
}

export const sections: Section[] = componentPages.map((page) => {
  const specimen = specimens[page.slug];
  if (!specimen) throw new Error(`explore: no specimen for the docs page "${page.slug}"`);
  const grid = expandSpecimen(page.slug, getExport(page.members[0]), specimen);
  const count = `${grid.cells.length} ${grid.cells.length === 1 ? "specimen" : "specimens"}`;
  const axes = [specimen.rows, specimen.columns].filter(Boolean).join(" × ");
  return {
    slug: page.slug,
    title: page.title,
    names: page.members.join(" "),
    summary: axes ? `${axes}, ${count}` : count,
    hydrate: specimen.hydrate ?? false,
    grid,
  };
});

const cells = sections.flatMap((s) => s.grid.cells);
const distinct = (values: Array<string | null>) => [...new Set(values.filter((v): v is string => v !== null))];

export const options: Options = {
  variants: distinct(cells.map((c) => c.variant)),
  sizes: distinct(cells.map((c) => c.size)).sort((a, b) => Number(a) - Number(b)),
};

/** The markdown twin, /docs/explore.md. */
export function exploreMd(): string {
  return [
    "# Explore",
    "",
    "Every Psi component with the variants, sizes and states the explorer shows, from /docs/explore/.",
    "",
    ...sections.flatMap((s) => [
      `## [${s.title}](https://psi.kurkin.de/docs/components/${s.slug}.md)`,
      "",
      `${s.summary}: ${s.grid.cells.map((c) => `\`${c.label}\``).join(" · ")}`,
      "",
    ]),
  ].join("\n");
}
