import type { UpgradeEntry } from "./types.js";

const CHANGELOG = "https://github.com/handamade/psi/blob/main/packages/react/CHANGELOG.md";
const LEAD =
  "What an app can notice after this upgrade with none of its own code changed: DOM and attributes, focus, names and " +
  "announcements, sizes and looks, behaviour. New features are not here; the changelog has them: " +
  `${CHANGELOG} (and the same file in packages/tokens, charts and mcp).`;

type Version = [number, number, number];

/** "0.45.0", "0.45" (as 0.45.0), "v0.45.0" and package.json's "^0.45.0" or "~0.45.0"; null for anything else. */
function parse(text: string): Version | null {
  const m = text.match(/^[v^~]?(\d+)\.(\d+)(?:\.(\d+))?$/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null;
}

const compare = (a: Version, b: Version) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function release(u: UpgradeEntry): string[] {
  return [`## ${u.version}`, u.notes?.length ? u.notes.map((n) => `- ${n}`).join("\n") : "Nothing an app can notice."];
}

/** "0.45.0", "0.44.0 and 0.45.0", "0.33.0 to 0.45.0", from a newest-first list. */
function span(versions: string[]): string {
  const [last, first] = [versions[0], versions[versions.length - 1]];
  if (versions.length === 1) return first;
  return versions.length === 2 ? `${first} and ${last}` : `${first} to ${last}`;
}

export interface UpgradePage {
  id: string;
  title: string;
  markdown: string;
}

/**
 * D183: the notes of every release after a version (`0.45.0`), of a range that
 * ends at another (`0.45.0..0.47.0`), or of every release that has them
 * (`all`). Null when `range` is none of these.
 *
 * @param upgrades every release this index knows, newest first
 */
export function upgradePage(range: string, upgrades: UpgradeEntry[]): UpgradePage | null {
  if (range === "all") {
    const noted = upgrades.filter((u) => u.notes);
    const body = noted.length ? noted.flatMap(release) : ["No release has upgrade notes yet."];
    return { id: "upgrade:all", title: "Upgrade notes", markdown: ["# Upgrade notes", LEAD, ...body].join("\n\n") + "\n" };
  }

  const ends = range.split("..").map(parse);
  const [from, to] = ends;
  const latest = upgrades[0] && parse(upgrades[0].version);
  if (ends.length > 2 || !from || to === null || !latest || (to && compare(from, to) > 0)) return null;

  const end = to && compare(to, latest) < 0 ? to : latest;
  const within = upgrades.filter((u) => {
    const v = parse(u.version)!;
    return compare(v, from) > 0 && compare(v, end) <= 0;
  });
  const noted = within.filter((u) => u.notes);
  const older = within.filter((u) => !u.notes).map((u) => u.version);

  const id = `upgrade:${from.join(".")}${to ? `..${to.join(".")}` : ""}`;
  const ahead = compare(from, latest) >= 0;
  const title = ahead ? `Upgrade notes after Psi ${from.join(".")}` : `Upgrade notes: Psi ${from.join(".")} to ${end.join(".")}`;
  const parts = [`# ${title}`];
  if (ahead || (to && compare(to, latest) > 0)) {
    parts.push(
      `This server describes Psi ${latest.join(".")}${ahead ? ", so it knows nothing later" : " and nothing later"}. ` +
        "The hosted server, https://psi.kurkin.de/mcp, describes the newest release.",
    );
  }
  if (noted.length) parts.push(LEAD, ...noted.flatMap(release));
  if (older.length) {
    parts.push(
      `${span(older)} ${older.length === 1 ? "was" : "were"} released before upgrade notes. That does not mean nothing ` +
        `changed: read ${older.length === 1 ? "its entry" : "their entries"} in ${CHANGELOG}.`,
    );
  }
  if (!within.length && !ahead) {
    parts.push(compare(from, end) === 0 ? `Both ends of this range are Psi ${from.join(".")}.` : "Psi had no release in this range.");
  }
  return { id, title, markdown: parts.join("\n\n") + "\n" };
}
