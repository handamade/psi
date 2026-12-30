import { getCollection } from "astro:content";

import { GUIDE_ORDER } from "../content/docs-nav";
import { tokenPages } from "../content/token-pages";
import { componentEntries } from "./components-index";

export interface TwinEntry {
  url: string;
  title: string;
  summary: string;
}

/** Every docs page's markdown twin, in nav order. Lives apart from
 * markdown.ts because `astro:content` does not exist under Vitest. */
export async function allTwins(): Promise<TwinEntry[]> {
  const guides = await getCollection("guides");
  const byId = new Map(guides.map((g) => [g.id, g]));
  return [
    { url: "/docs/index.md", title: "Docs overview", summary: "Where to start, and what is here." },
    ...GUIDE_ORDER.map((id) => {
      const g = byId.get(id)!;
      return { url: `/docs/get-started/${id}.md`, title: g.data.title, summary: g.data.description };
    }),
    { url: "/docs/changelog.md", title: "Changelog", summary: "Every Psi release, newest first." },
    { url: "/docs/explore.md", title: "Explore", summary: "Every component with the variants, sizes and states it has." },
    { url: "/docs/icons.md", title: "Icons", summary: "Every Psi icon with its import and its keywords, and the props they share." },
    { url: "/docs/color-map.md", title: "Color map", summary: "Colors sorted by how well they read, with their values, and combinations of three that become a theme." },
    { url: "/docs/components.md", title: "Components", summary: "Every Psi component, with what it is for." },
    ...componentEntries().map((e) => ({
      url: `/docs/components/${e.slug}.md`,
      title: e.title,
      summary: e.summary,
    })),
    ...tokenPages.map((p) => ({
      url: `/docs/tokens/${p.slug}.md`,
      title: `${p.title} tokens`,
      summary: `Psi's ${p.title.toLowerCase()} tokens with values in every theme.`,
    })),
  ];
}
