import type * as Generate from "@handamade/psi-tokens/generate";
import { ContrastSolveError } from "@handamade/psi-tokens/generate";
import { describe, expect, it, vi } from "vitest";

import { ThemeError, themeMarkdown } from "../src/theme.js";

const solver = vi.hoisted(() => ({ error: new Error() }));
vi.mock("@handamade/psi-tokens/generate", async (original) => ({
  ...(await original<typeof Generate>()),
  deriveTheme: () => {
    throw solver.error;
  },
}));

describe("a theme that cannot be made (D205)", () => {
  it("is about WCAG AA when the solver says so", () => {
    solver.error = new ContrastSolveError("fgDanger cannot clear 4.5:1");
    expect(() => themeMarkdown({ hue: 10 })).toThrow(ThemeError);
    expect(() => themeMarkdown({ hue: 10 })).toThrow(/WCAG AA: fgDanger cannot clear/);
  });

  it("is a bug otherwise, and keeps its own words", () => {
    solver.error = new TypeError("undefined is not a function");
    expect(() => themeMarkdown({ hue: 10 })).toThrow(solver.error);
  });
});
