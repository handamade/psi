import { componentPages } from "../content/component-pages";
import { getExport, summary } from "./components";

const SITE = "https://psi.kurkin.de";

export const COMPONENTS_INDEX_INTRO =
  "Every Psi component, with what it is for. Parts such as MenuItem are on their component’s page.";

export interface ComponentEntry {
  slug: string;
  title: string;
  summary: string;
}

/** Every component page with its one-line summary, in nav order. */
export const componentEntries = (): ComponentEntry[] =>
  componentPages.map((p) => ({
    slug: p.slug,
    title: p.title,
    summary: summary(getExport(p.members[0]).description),
  }));

/** The components index's markdown twin. Like the changelog's, the site writes
 * it and it is not in the MCP's index. */
export function componentsIndexMd(entries: ComponentEntry[]): string {
  const items = entries.map((e) => `- [${e.title}](${SITE}/docs/components/${e.slug}.md): ${e.summary}`);
  return ["# Components", "", COMPONENTS_INDEX_INTRO, "", ...items].join("\n") + "\n";
}
