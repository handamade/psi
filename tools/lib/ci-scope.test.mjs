import { describe, expect, it } from "vitest";
import { ciScope } from "./ci-scope.mjs";

/** Firefox and WebKit drive the same Storybook as `vr` (D218). */
const storybook = (runs) => ({ vr: runs, firefox: runs, webkit: runs });

describe("ciScope", () => {
  it("runs everything when there is no diff to read", () => {
    expect(ciScope(null)).toEqual({ ...storybook(true), site: true });
    expect(ciScope([])).toEqual({ ...storybook(true), site: true });
  });

  it("skips both gates for docs, changesets, eval runs and root markdown", () => {
    expect(ciScope(["docs/figma-library.json"])).toEqual({ ...storybook(false), site: false });
    expect(
      ciScope([".changeset/ci-scope.md", "tools/generation-eval/runs/2026-12-08.md", "CLAUDE.md", "README.md", "TODOS.md"]),
    ).toEqual({ ...storybook(false), site: false });
  });

  it("runs the site gate, not vr, when a spec changes: the home page counts decisions", () => {
    expect(ciScope(["docs/superpowers/specs/2026-12-08-x-design.md"])).toEqual({ ...storybook(false), site: true });
    expect(ciScope(["docs/superpowers/plans/2026-12-08-x.md"])).toEqual({ ...storybook(false), site: false });
  });

  it("runs both as soon as one file is not inert", () => {
    expect(ciScope(["docs/figma-library.json", "packages/react/src/Button/Button.css"])).toEqual({ ...storybook(true), site: true });
    expect(ciScope([".github/workflows/ci.yml"])).toEqual({ ...storybook(true), site: true });
    expect(ciScope(["llms.txt"])).toEqual({ ...storybook(true), site: true });
  });

  it("matches markdown and docs/ at the root only", () => {
    expect(ciScope(["packages/react/README.md"])).toEqual({ ...storybook(true), site: true });
    expect(ciScope(["packages/docs/guides/theming.mdx"])).toEqual({ ...storybook(true), site: true });
    expect(ciScope(["apps/site/docs/x.md"])).toEqual({ ...storybook(true), site: true });
  });
});
