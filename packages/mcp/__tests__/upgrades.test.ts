import { describe, expect, it } from "vitest";
import { upgradePage } from "../src/upgrades.js";
import type { UpgradeEntry } from "../src/types.js";

const upgrades: UpgradeEntry[] = [
  { version: "0.47.1", notes: [] },
  { version: "0.47.0", notes: ["`Menu`: two."] },
  { version: "0.46.0", notes: ["`Tag`: one.", "`Table`: three."] },
  { version: "0.45.0", notes: null },
  { version: "0.44.0", notes: null },
];
const page = (range: string) => upgradePage(range, upgrades)?.markdown;

describe("upgradePage", () => {
  it("lists every release after the version the app has, newest first", () => {
    const md = page("0.45.0")!;
    expect(md).toMatch(/^# Upgrade notes: Psi 0\.45\.0 to 0\.47\.1\n/);
    expect(md.indexOf("## 0.47.0")).toBeLessThan(md.indexOf("## 0.46.0"));
    expect(md).toContain("- `Tag`: one.\n- `Table`: three.");
    expect(md).not.toContain("0.44.0");
    expect(md).not.toContain("before upgrade notes");
  });

  it("says a release has nothing to notice when its changesets said so", () => {
    expect(page("0.47.0")).toContain("## 0.47.1\n\nNothing an app can notice.");
  });

  it("stops at the second version of a range, itself included", () => {
    const md = page("0.45.0..0.46.0")!;
    expect(md).toMatch(/^# Upgrade notes: Psi 0\.45\.0 to 0\.46\.0\n/);
    expect(md).toContain("## 0.46.0");
    expect(md).not.toContain("## 0.47.0");
  });

  it("names the releases from before the notes, and never calls them unchanged", () => {
    const md = page("0.43.0")!;
    expect(md).toContain("0.44.0 and 0.45.0 were released before upgrade notes");
    expect(md).toContain("https://github.com/handamade/psi/blob/main/packages/react/CHANGELOG.md");
    expect(md).not.toContain("## 0.45.0");
  });

  it("lists every release that has notes for 'all'", () => {
    const md = page("all")!;
    expect(md).toMatch(/^# Upgrade notes\n/);
    for (const v of ["0.47.1", "0.47.0", "0.46.0"]) expect(md).toContain(`## ${v}\n`);
    expect(md).not.toContain("## 0.45.0");
  });

  it("says which release it describes when asked past it", () => {
    for (const range of ["0.47.1", "0.48.0"]) {
      const md = page(range)!;
      expect(md).toContain("This server describes Psi 0.47.1");
      expect(md).toContain("https://psi.kurkin.de/mcp");
      expect(md).not.toContain("## ");
    }
    const past = page("0.46.0..0.50.0")!;
    expect(past).toMatch(/^# Upgrade notes: Psi 0\.46\.0 to 0\.47\.1\n/);
    expect(past).toContain("This server describes Psi 0.47.1");
    expect(past).toContain("## 0.47.0");
  });

  it("takes a version without its patch number, or with a v", () => {
    expect(upgradePage("0.45", upgrades)).toEqual(upgradePage("0.45.0", upgrades));
    expect(upgradePage("v0.45.0..v0.46", upgrades)).toEqual(upgradePage("0.45.0..0.46.0", upgrades));
    expect(upgradePage("0.45.0", upgrades)?.id).toBe("upgrade:0.45.0");
  });

  it("takes a version as package.json writes it", () => {
    for (const range of ["^0.45.0", "~0.45.0"]) expect(upgradePage(range, upgrades)).toEqual(upgradePage("0.45.0", upgrades));
  });

  it("does not say a release is missing when both ends are the same one", () => {
    const md = page("0.46.0..0.46.0")!;
    expect(md).toContain("Both ends of this range are Psi 0.46.0");
    expect(md).not.toContain("no release");
  });

  it("compares versions as numbers", () => {
    const ten: UpgradeEntry[] = [{ version: "0.10.0", notes: ["`Tag`: ten."] }, { version: "0.9.0", notes: ["`Tag`: nine."] }];
    const md = upgradePage("0.9.0", ten)!.markdown;
    expect(md).toContain("ten.");
    expect(md).not.toContain("nine.");
  });

  it("is null for what is not a version, and for a range that runs backwards", () => {
    for (const range of ["", "latest", "1", "0.45.0..", "0.46.0..0.45.0", "0.45.0...0.46.0"]) {
      expect(upgradePage(range, upgrades)).toBeNull();
    }
  });

  it("answers while no release has notes yet", () => {
    const none: UpgradeEntry[] = [{ version: "0.45.0", notes: null }, { version: "0.44.0", notes: null }];
    expect(upgradePage("all", none)!.markdown).toContain("No release has upgrade notes yet");
    expect(upgradePage("0.44.0", none)!.markdown).toContain("0.45.0 was released before upgrade notes");
  });
});
