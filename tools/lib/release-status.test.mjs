import { describe, expect, it } from "vitest";
import { ageInDays, changesetBump, isChangesetFile, nextVersion, statusReport } from "./release-status.mjs";

describe("isChangesetFile", () => {
  it("takes every markdown file but the README", () => {
    expect(isChangesetFile("d147-focus-contract.md")).toBe(true);
    expect(isChangesetFile("README.md")).toBe(false);
    expect(isChangesetFile("config.json")).toBe(false);
  });
});

describe("changesetBump", () => {
  it("reads the bump from the front matter", () => {
    expect(changesetBump('---\n"@handamade/psi-react": minor\n---\n\nText.\n')).toBe("minor");
  });

  it("takes the largest bump when several packages are listed", () => {
    const text = '---\n"@handamade/psi-tokens": patch\n"@handamade/psi-react": minor\n---\n\nText.\n';
    expect(changesetBump(text)).toBe("minor");
  });

  it("accepts single quotes, no quotes and CRLF line ends", () => {
    expect(changesetBump("---\r\n'@handamade/psi-mcp': patch\r\n---\r\n")).toBe("patch");
    expect(changesetBump("---\n@handamade/psi-mcp: major\n---\n")).toBe("major");
  });

  it("returns null for an empty changeset or no front matter", () => {
    expect(changesetBump("---\n---\n\nNothing to release.\n")).toBeNull();
    expect(changesetBump("Just text.\n")).toBeNull();
  });
});

describe("ageInDays", () => {
  it("counts whole days between two dates", () => {
    expect(ageInDays("2026-11-27", "2026-11-27")).toBe(0);
    expect(ageInDays("2026-11-27", "2026-12-07")).toBe(10);
    expect(ageInDays("2026-11-30", "2026-12-01")).toBe(1);
  });
});

describe("nextVersion", () => {
  it("applies the largest pending bump", () => {
    expect(nextVersion("0.39.0", ["patch"])).toBe("0.39.1");
    expect(nextVersion("0.39.2", ["patch", "minor"])).toBe("0.40.0");
    expect(nextVersion("0.39.2", ["minor", "major"])).toBe("1.0.0");
  });

  it("returns null when nothing bumps", () => {
    expect(nextVersion("0.39.0", [])).toBeNull();
  });
});

describe("statusReport", () => {
  const base = { current: "0.39.0", today: "2026-12-18", warnDays: 10, failDays: 21 };
  const cs = (file, added, bump = "minor") => ({ file, bump, added });

  it("says nothing is pending for an empty folder", () => {
    const r = statusReport({ ...base, changesets: [] });
    expect(r.lines).toEqual(["release-status: nothing pending; 0.39.0 is current"]);
    expect(r.warnings).toEqual([]);
    expect(r.failures).toEqual([]);
  });

  it("leads with the count and the next version, then one line per changeset, oldest first", () => {
    const r = statusReport({ ...base, changesets: [cs("b.md", "2026-12-15", "patch"), cs("a.md", "2026-12-10")] });
    expect(r.lines[0]).toBe("release-status: 2 pending changesets; the next release is 0.40.0 (from 0.39.0)");
    expect(r.lines[1]).toContain("a.md");
    expect(r.lines[1]).toContain("8 days");
    expect(r.lines[2]).toContain("b.md");
  });

  it("is quiet at 9 days and warns at 10", () => {
    expect(statusReport({ ...base, changesets: [cs("a.md", "2026-12-09")] }).warnings).toEqual([]);
    const r = statusReport({ ...base, changesets: [cs("a.md", "2026-12-08")] });
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0].file).toBe("a.md");
    expect(r.warnings[0].message).toContain("10 days");
    expect(r.failures).toEqual([]);
  });

  it("still only warns at 20 days and fails at 21, saying to cut the release", () => {
    expect(statusReport({ ...base, changesets: [cs("a.md", "2026-11-28")] }).failures).toEqual([]);
    const r = statusReport({ ...base, changesets: [cs("a.md", "2026-11-27")] });
    expect(r.failures).toHaveLength(1);
    expect(r.failures[0].message).toContain("21 days");
    expect(r.failures[0].message).toContain("Cut the release");
    expect(r.warnings).toEqual([]);
  });

  it("treats a changeset not yet in git history as added today", () => {
    const r = statusReport({ ...base, changesets: [cs("new.md", null)] });
    expect(r.lines[1]).toContain("0 days");
    expect(r.warnings).toEqual([]);
  });

  it("reports when pending changesets bump nothing", () => {
    const r = statusReport({ ...base, changesets: [cs("empty.md", "2026-12-18", null)] });
    expect(r.lines[0]).toBe("release-status: 1 pending changeset; no package version changes (from 0.39.0)");
  });

  it("warns about a changeset without upgrade notes, whatever its age (D183)", () => {
    const r = statusReport({
      ...base,
      changesets: [{ ...cs("a.md", "2026-12-18"), unnoted: true }, { ...cs("b.md", "2026-12-18"), unnoted: false }],
    });
    expect(r.warnings).toEqual([
      { file: "a.md", message: "a.md has no upgrade notes; write them before the release (.changeset/README.md)." },
    ]);
    expect(r.failures).toEqual([]);
  });
});
