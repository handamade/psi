import { describe, expect, it } from "vitest";
import { shouldBuild } from "./deploy-gate.mjs";

const minor = '---\n"@handamade/psi-react": minor\n---\n\nText.\n';
const patch = '---\n"@handamade/psi-react": patch\n---\n\nText.\n';
const none = "---\n---\n\nNo version change.\n";
const readme = "# Changesets\n";

describe("shouldBuild", () => {
  it("always builds a deployment that is not production, even with a pending minor", () => {
    const changesets = [{ file: "d1.md", text: minor }];
    expect(shouldBuild({ vercelEnv: "preview", changesets })).toEqual({
      build: true,
      reason: "deploy-gate: preview deployment; always built",
    });
    expect(shouldBuild({ vercelEnv: "development", changesets }).build).toBe(true);
    expect(shouldBuild({ vercelEnv: undefined, changesets })).toEqual({
      build: true,
      reason: "deploy-gate: unset deployment; always built",
    });
    expect(shouldBuild({ vercelEnv: "", changesets }).reason).toBe("deploy-gate: unset deployment; always built");
  });

  it("builds production when nothing is pending", () => {
    expect(shouldBuild({ vercelEnv: "production", changesets: [] })).toEqual({
      build: true,
      reason: "deploy-gate: no pending changeset; production follows this release",
    });
  });

  it("builds production when the folder holds only the README and config.json", () => {
    const changesets = [
      { file: "README.md", text: readme },
      { file: "config.json", text: "{}" },
    ];
    expect(shouldBuild({ vercelEnv: "production", changesets }).build).toBe(true);
  });

  it("skips production while one changeset with a bump is pending, and names it", () => {
    expect(shouldBuild({ vercelEnv: "production", changesets: [{ file: "fix-a.md", text: patch }] })).toEqual({
      build: false,
      reason: "deploy-gate: 1 pending changeset (fix-a.md); production waits for the release",
    });
  });

  it("builds production when the only changeset asks for no bump", () => {
    expect(shouldBuild({ vercelEnv: "production", changesets: [{ file: "docs-only.md", text: none }] }).build).toBe(true);
  });

  it("counts and lists every pending changeset, sorted", () => {
    const changesets = [
      { file: "zeta.md", text: minor },
      { file: "README.md", text: readme },
      { file: "alpha.md", text: patch },
      { file: "docs-only.md", text: none },
    ];
    expect(shouldBuild({ vercelEnv: "production", changesets })).toEqual({
      build: false,
      reason: "deploy-gate: 2 pending changesets (alpha.md, zeta.md); production waits for the release",
    });
  });
});
