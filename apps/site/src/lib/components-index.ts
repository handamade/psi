import { componentPages, type ComponentPage } from "../content/component-pages";
import { getExport, summary } from "./components";

const SITE = "https://psi.kurkin.de";

export const COMPONENTS_INDEX_INTRO =
  "Every Psi component, with what it is for. Parts such as MenuItem are on their component’s page.";

/** D166: the Charts heading's line on the index. */
export const CHARTS_INDEX_INTRO = "From @handamade/psi-charts, a separate package that builds on these components.";

export interface ComponentEntry {
  slug: string;
  title: string;
  summary: string;
  /** D166: set on a chart page, which the index lists under Charts. */
  package?: ComponentPage["package"];
}

/** Every component page with its one-line summary, in nav order: react's,
 * then the charts'. */
export const componentEntries = (): ComponentEntry[] =>
  componentPages.map((p) => ({
    slug: p.slug,
    title: p.title,
    summary: summary(getExport(p.members[0]).description),
    ...(p.package ? { package: p.package } : {}),
  }));

/** The components index's markdown twin. Like the changelog's, the site writes
 * it and it is not in the MCP's index. */
export function componentsIndexMd(entries: ComponentEntry[]): string {
  const item = (e: ComponentEntry) => `- [${e.title}](${SITE}/docs/components/${e.slug}.md): ${e.summary}`;
  const charts = entries.filter((e) => e.package);
  return (
    [
      "# Components",
      "",
      COMPONENTS_INDEX_INTRO,
      "",
      ...entries.filter((e) => !e.package).map(item),
      ...(charts.length > 0 ? ["", "## Charts", "", CHARTS_INDEX_INTRO, "", ...charts.map(item)] : []),
    ].join("\n") + "\n"
  );
}
