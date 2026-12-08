import { describe, expect, it } from "vitest";
import { ciScope } from "./ci-scope.mjs";

describe("ciScope", () => {
  it("runs everything when there is no diff to read", () => {
    expect(ciScope(null)).toEqual({ vr: true, site: true });
    expect(ciScope([])).toEqual({ vr: true, site: true });
  });

  it("skips both gates for docs, changesets, eval runs and root markdown", () => {
    expect(ciScope(["docs/figma-library.json"])).toEqual({ vr: false, site: false });
    expect(
      ciScope([".changeset/ci-scope.md", "tools/generation-eval/runs/2026-12-08.md", "CLAUDE.md", "README.md", "TODOS.md"]),
    ).toEqual({ vr: false, site: false });
  });

  it("runs the site gate, not vr, when a spec changes: the home page counts decisions", () => {
    expect(ciScope(["docs/superpowers/specs/2026-12-08-x-design.md"])).toEqual({ vr: false, site: true });
    expect(ciScope(["docs/superpowers/plans/2026-12-08-x.md"])).toEqual({ vr: false, site: false });
  });

  it("runs both as soon as one file is not inert", () => {
    expect(ciScope(["docs/figma-library.json", "packages/react/src/Button/Button.css"])).toEqual({ vr: true, site: true });
    expect(ciScope([".github/workflows/ci.yml"])).toEqual({ vr: true, site: true });
    expect(ciScope(["llms.txt"])).toEqual({ vr: true, site: true });
  });

  it("matches markdown and docs/ at the root only", () => {
    expect(ciScope(["packages/react/README.md"])).toEqual({ vr: true, site: true });
    expect(ciScope(["packages/docs/guides/theming.mdx"])).toEqual({ vr: true, site: true });
    expect(ciScope(["apps/site/docs/x.md"])).toEqual({ vr: true, site: true });
  });
});
