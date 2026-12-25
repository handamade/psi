import { componentPages } from "@handamade/psi-docs";

/** A Shiki decoration that draws a piece of code as a link. */
export interface CodeLink {
  start: number;
  end: number;
  tagName: "a";
  properties: { href: string };
}

const pageOf = new Map(componentPages.flatMap((p) => [...p.members, ...(p.hooks ?? [])].map((name) => [name, `/docs/components/${p.slug}/`] as const)));
const hrefOf = (name: string) => pageOf.get(name) ?? (/^Icon[A-Z]/.test(name) ? "/docs/icons/" : undefined);

/** D217: links from the names an example imports from Psi, in that import and
 * where one opens a tag, to their docs pages. A word in a comment, a string or
 * a closing tag stays text. */
export function componentLinks(source: string): CodeLink[] {
  const links: CodeLink[] = [];
  const add = (name: string, start: number) => {
    const href = hrefOf(name);
    if (href) links.push({ start, end: start + name.length, tagName: "a", properties: { href } });
  };
  const imported = new Set<string>();
  for (const block of source.matchAll(/import \{([^}]*)\} from "@handamade\/psi-[^"]*"/g)) {
    const from = block.index + block[0].indexOf("{") + 1;
    for (const m of block[1].matchAll(/\w+/g)) {
      imported.add(m[0]);
      add(m[0], from + m.index);
    }
  }
  for (const m of source.matchAll(/<([A-Z]\w*)/g)) if (imported.has(m[1])) add(m[1], m.index + 1);
  return links;
}
