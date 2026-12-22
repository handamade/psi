// D183: a changeset ends in its upgrade notes, the changes an app can notice
// with none of its own code changed. The one reading of that section: the check
// (tools/check-docs-drift.mjs) reads a changeset with it, and the MCP's build
// (packages/mcp/scripts/read-upgrades.ts) reads the changelogs the changesets
// end up in. Pure, so it tests without files.
import { changesetBump } from "./release-status.mjs";

const MARKER = /^\*\*Upgrade notes:\*\*[ \t]*(.*)$/m;
const BULLET = /^[-*] +/;

/**
 * Changesets whose pull requests were open when the check merged. The check
 * lets them pass without the section and `pnpm release:status` warns about
 * them. Empty the list with the 0.46.0 release.
 */
export const EXCUSED = ["d176-messages.md"];

/**
 * The notes in one changeset's text: `[]` for an explicit "none", `null` when
 * there is no section or it cannot be read as a list. The section is the last
 * thing in the text, so anything after the list makes it unreadable instead of
 * being dropped in silence.
 *
 * @param {string} text
 * @returns {string[] | null}
 */
export function upgradeNotes(text) {
  const body = text.replace(/\r\n/g, "\n");
  const marker = body.match(MARKER);
  if (!marker) return null;
  const rest = body.slice(marker.index + marker[0].length).trim();
  if (marker[1].trim() !== "") return /^none\.?$/i.test(marker[1].trim()) && rest === "" ? [] : null;

  const notes = [];
  let afterBlank = false;
  for (const line of rest.split("\n")) {
    if (line.trim() === "") {
      afterBlank = true;
      continue;
    }
    // As in Markdown: a line straight under a note continues it, indented or
    // not; after a blank line only an indented one does.
    if (BULLET.test(line)) notes.push(line.replace(BULLET, "").trim());
    else if (notes.length > 0 && (/^\s/.test(line) || !afterBlank)) notes[notes.length - 1] += ` ${line.trim()}`;
    else return null;
    afterBlank = false;
  }
  return notes.length > 0 ? notes : null;
}

/**
 * Why a pending changeset fails the check, or null when it passes. One that
 * bumps no package reaches no changelog, so it needs no section.
 *
 * @param {{ file: string, text: string }} changeset
 * @returns {string | null}
 */
export function sectionProblem({ file, text }) {
  if (changesetBump(text) === null || upgradeNotes(text) !== null) return null;
  return [
    `.changeset/${file} does not end in upgrade notes (D183). List what an app can notice after`,
    "upgrading with none of its own code changed: DOM and attributes, focus, names and",
    "announcements, sizes and looks, behaviour. One line each, breaking changes included,",
    "as the last thing in the file:",
    "",
    "  **Upgrade notes:**",
    "",
    "  - `Tag`: the label has an `id` only when the tag has a dismiss button.",
    "",
    "or, when there is nothing to notice:",
    "",
    "  **Upgrade notes:** none",
    "",
    "What belongs there: .changeset/README.md",
  ].join("\n");
}

const compareDescending = (a, b) => {
  const [x, y] = [a.split(".").map(Number), b.split(".").map(Number)];
  return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
};

/**
 * Every release in the packages' changelogs, newest first, with the notes of
 * all its changesets. A changeset is in the changelog of each package it names,
 * so a note is kept once. `notes` is null for a release with no section at all:
 * it is older than the notes, which is not the same as nothing to notice.
 *
 * @param {string[]} changelogs the text of each package's CHANGELOG.md
 * @returns {Array<{ version: string, notes: string[] | null }>}
 */
export function changelogUpgrades(changelogs) {
  /** @type {Map<string, Set<string> | null>} */
  const releases = new Map();
  for (const changelog of changelogs) {
    for (const release of changelog.replace(/\r\n/g, "\n").split(/^## /m).slice(1)) {
      const version = release.match(/^\d+\.\d+\.\d+/)?.[0];
      if (!version) continue;
      if (!releases.has(version)) releases.set(version, null);
      // An entry is a top-level list item; everything after its first line is
      // the changeset's text, indented by two. The commit's hash comes off, or a
      // changeset that is nothing but its notes would hide them behind it.
      for (const entry of release.split(/^- /m).slice(1)) {
        const own = entry.split(/^### /m)[0].replace(/^[0-9a-f]{7,40}: /, "").replace(/^ {2}/gm, "");
        const notes = upgradeNotes(own);
        if (!notes) continue;
        const all = releases.get(version) ?? new Set();
        for (const note of notes) all.add(note);
        releases.set(version, all);
      }
    }
  }
  return [...releases]
    .map(([version, notes]) => ({ version, notes: notes && [...notes] }))
    .sort((a, b) => compareDescending(a.version, b.version));
}
