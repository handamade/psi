import { describe, expect, it } from "vitest";
import { evalFreshness, figmaWarning, minorReleaseDates, minorsBehind, newestRun, releaseDates } from "./release-checks.mjs";

const tag = (pkg, version, date) => `@handamade/psi-${pkg}@${version}\t${date}`;
// The three packages are tagged together at one version (lockstep).
const release = (version, date) => ["tokens", "react", "mcp"].map((p) => tag(p, version, date));

describe("newestRun", () => {
  it("orders by name, so a suffixed run is newer than the plain one of the same day", () => {
    expect(newestRun(["2026-08-07.md", "2026-08-07-b.md", "2026-07-21.md"])).toEqual({
      file: "2026-08-07-b.md",
      date: "2026-08-07",
    });
  });

  it("ignores files that are not runs", () => {
    expect(newestRun(["README.md", "2026-07-15.md", "notes.txt", "2026-13.md"])).toEqual({
      file: "2026-07-15.md",
      date: "2026-07-15",
    });
  });

  it("returns null when there are no runs", () => {
    expect(newestRun([])).toBeNull();
    expect(newestRun(["README.md"])).toBeNull();
  });
});

describe("releaseDates", () => {
  it("counts a version once across its three package tags, at its earliest date", () => {
    const lines = [tag("tokens", "0.37.0", "2026-11-18"), tag("react", "0.37.0", "2026-11-19"), tag("mcp", "0.37.0", "2026-11-18")];
    expect([...releaseDates(lines)]).toEqual([["0.37.0", "2026-11-18"]]);
  });

  it("ignores tags that are not Psi package releases", () => {
    const lines = ["v1.0.0\t2026-01-01", "@other/pkg@1.0.0\t2026-01-01", "", ...release("0.1.0", "2026-06-01")];
    expect([...releaseDates(lines).keys()]).toEqual(["0.1.0"]);
  });
});

describe("minorReleaseDates", () => {
  it("keys by minor, at the earliest date of any version in it", () => {
    const lines = [...release("0.40.0", "2026-12-05"), ...release("0.40.1", "2026-12-07"), ...release("0.41.0", "2026-12-12")];
    expect([...minorReleaseDates(lines)]).toEqual([
      ["0.40", "2026-12-05"],
      ["0.41", "2026-12-12"],
    ]);
  });
});

describe("evalFreshness", () => {
  const tags = [
    ...release("0.39.0", "2026-11-27"),
    ...release("0.40.0", "2026-12-05"),
    ...release("0.40.1", "2026-12-07"),
  ];

  it("passes a minor release when no minor was tagged after the run", () => {
    const r = evalFreshness({ runFiles: ["2026-12-05.md"], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r).toMatchObject({ ok: true, since: 0, newest: "2026-12-05.md" });
  });

  it("does not count a patch tagged after the run", () => {
    const r = evalFreshness({ runFiles: ["2026-12-06.md"], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r).toMatchObject({ ok: true, since: 0 });
  });

  it("refuses a minor release when a minor was tagged after the run, naming the run and how to log one", () => {
    const r = evalFreshness({ runFiles: ["2026-11-18.md", "2026-11-27.md"], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r.ok).toBe(false);
    expect(r.since).toBe(1);
    expect(r.message).toContain("runs/2026-11-27.md");
    expect(r.message).toContain("1 minor release");
    expect(r.message).toContain("PROMPT.md");
    expect(r.message).toContain("RUBRIC.md");
  });

  it("refuses a major release the same way", () => {
    const r = evalFreshness({ runFiles: ["2026-11-27.md"], tagLines: tags, limit: 1, released: "1.0.0" });
    expect(r.ok).toBe(false);
  });

  it("never refuses a patch release, even with a stale run", () => {
    const r = evalFreshness({ runFiles: ["2026-08-07.md"], tagLines: tags, limit: 1, released: "0.40.2" });
    expect(r.ok).toBe(true);
    expect(r.message).toContain("patch release");
  });

  it("refuses a minor release when there is no run at all", () => {
    const r = evalFreshness({ runFiles: [], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r).toMatchObject({ ok: false, newest: null });
    expect(r.message).toContain("PROMPT.md");
  });
});

describe("minorsBehind", () => {
  it("counts minors within a major", () => {
    expect(minorsBehind("0.27.0", "0.37.0")).toBe(10);
    expect(minorsBehind("0.37.0", "0.37.2")).toBe(0);
    expect(minorsBehind("0.38.0", "0.37.0")).toBe(0);
  });

  it("treats a major behind as infinitely behind", () => {
    expect(minorsBehind("0.37.0", "1.0.0")).toBe(Infinity);
  });
});

describe("figmaWarning", () => {
  it("is quiet when the stamp is at most one minor behind", () => {
    expect(figmaWarning({ stamp: { reflects: "0.37.0" }, released: "0.37.0" })).toBeNull();
    expect(figmaWarning({ stamp: { reflects: "0.37.0" }, released: "0.38.0" })).toBeNull();
  });

  it("warns when the stamp is more than one minor behind, naming both versions", () => {
    const w = figmaWarning({ stamp: { reflects: "0.37.0" }, released: "0.39.0" });
    expect(w).toContain("0.37.0");
    expect(w).toContain("0.39.0");
    expect(w).toContain("docs/figma-library.json");
  });

  it("warns when the stamp is missing or unreadable", () => {
    expect(figmaWarning({ stamp: null, released: "0.37.0" })).toContain("docs/figma-library.json");
    expect(figmaWarning({ stamp: { reflects: "latest" }, released: "0.37.0" })).toContain("docs/figma-library.json");
  });
});
