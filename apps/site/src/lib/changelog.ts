import type { UpdateEntry } from "../content/updates";

const SITE = "https://psi.kurkin.de";

/** The changelog's markdown twin: one heading per update, newest first. */
export function changelogMd(entries: UpdateEntry[]): string {
  const parts = ["# Changelog", "", "Every Psi release, newest first."];
  for (const e of entries) {
    parts.push("", `## ${e.title}`, "", `${e.date} · ${e.tag}`, "", e.body);
    if (e.links && e.links.length > 0) {
      const absolute = (href: string) => (href.startsWith("/") ? `${SITE}${href}` : href);
      parts.push("", e.links.map((l) => `[${l.label}](${absolute(l.href)})`).join(" · "));
    }
  }
  return parts.join("\n") + "\n";
}

/** An entry's text, parted at its backticks, for the page to draw the names in `<code>`. */
export function codeParts(text: string): { code: boolean; text: string }[] {
  return text
    .split("`")
    .map((part, i) => ({ code: i % 2 === 1, text: part }))
    .filter((part) => part.text !== "");
}

/** The heading anchor for an entry: a release's version ("0-34-0"), or a slug of the
 * whole title, so titles that share a first word still get distinct anchors. */
export function entryAnchor(title: string): string {
  const version = /^(\d+\.\d+\.\d+)\b/.exec(title);
  const source = version ? version[1] : title;
  return source
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
