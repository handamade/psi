import { Marked, Renderer } from "marked";

const defaults = new Renderer();

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The generated docs write element names in prose ("a <button>", "<li> items"),
// outside code spans. Markdown would pass those through as real tags and leave
// them unclosed, swallowing the rest of the page — so raw HTML is shown as text.
function makeMarked(label: string) {
  let n = 0;
  return new Marked({
    gfm: true,
    renderer: {
      html({ text }) {
        return escapeHtml(text);
      },
      // A wide table scrolls inside its own keyboard-reachable region, as the
      // props tables do (ScrollRegion.astro). Region names must be unique on
      // the page, so a second table in one source is numbered.
      table(token) {
        n += 1;
        const name = n === 1 ? label : `${label} ${n}`;
        return region(escapeHtml(name), defaults.table.call(this, token));
      },
      // A long line scrolls inside its block, which the keyboard must reach too.
      code(token) {
        return defaults.code.call(this, token).replace(/^<pre>/, '<pre tabindex="0">');
      },
    },
  });
}

const region = (name: string, table: string) =>
  `<div class="docs-scroll" role="region" aria-label="${name}" tabindex="0">${table}</div>`;

/** D217: a guide's tables, each in a scroll region as mdToHtml's are. MDX renders
 * them as bare tables, from markdown and from JSX alike, so this works on the
 * HTML. A region takes the name of the heading above it, numbered when that
 * heading has more than one table. */
export function wrapTables(html: string, title: string): string {
  let heading = escapeHtml(title);
  const used = new Map<string, number>();
  return html.replace(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>|<table>[\s\S]*?<\/table>/g, (match, level?: string, text?: string) => {
    if (level) {
      heading = text!.replace(/<[^>]*>/g, "").replace(/"/g, "&quot;").trim();
      return match;
    }
    const n = (used.get(heading) ?? 0) + 1;
    used.set(heading, n);
    return region(n === 1 ? heading : `${heading} ${n}`, match);
  });
}

export const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export interface MdSection {
  /** 0 for what comes before the first heading. */
  depth: 0 | 2 | 3;
  text: string;
  slug: string;
  md: string;
}

/** D217: a generated page's markdown, cut at its headings, without its title. */
export function splitSections(md: string): MdSection[] {
  const [intro, ...rest] = md.replace(/^# .*\n/, "").split(/^(?=#{2,3} )/m);
  const sections = rest.map((part): MdSection => {
    const [, marks, text, body] = part.match(/^(#{2,3}) (.*)\n?([\s\S]*)$/)!;
    return { depth: marks.length as 2 | 3, text, slug: slugify(text), md: body.trim() };
  });
  return intro.trim() ? [{ depth: 0, text: "", slug: "", md: intro.trim() }, ...sections] : sections;
}

/** Renders a section of a generated doc (keyboard table, theming note).
 * `label` names any table's scroll region; it must differ per call on a page.
 * The input is our own build output, not user content. */
export function mdToHtml(src: string, label = "Table"): string {
  return makeMarked(label).parse(src, { async: false }) as string;
}
