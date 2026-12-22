import { describe, expect, it } from "vitest";
import { gatePorts } from "./gate-ports.mjs";

const LOCAL = {};
const worktree = (name) => `/home/dev/psi/.claude/worktrees/${name}`;

describe("gatePorts", () => {
  it("keeps the fixed ports in CI, whatever the path", () => {
    expect(gatePorts(worktree("a"), { CI: "true" })).toEqual({ vr: 6208, site: 6210 });
  });

  it("gives one checkout the same ports every time", () => {
    // The config and the specs load in separate processes and must agree.
    expect(gatePorts(worktree("a"), LOCAL)).toEqual(gatePorts(worktree("a"), LOCAL));
  });

  it("gives two checkouts different ports", () => {
    const a = gatePorts(worktree("a"), LOCAL);
    const b = gatePorts(worktree("b"), LOCAL);
    expect(new Set([a.vr, a.site, b.vr, b.site]).size).toBe(4);
  });

  it("never gives one checkout's vr port to another's site gate", () => {
    for (let i = 0; i < 500; i++) {
      const { vr, site } = gatePorts(worktree(`w${i}`), LOCAL);
      expect(vr % 2).toBe(0);
      expect(site % 2).toBe(1);
    }
  });

  it("stays between the ports browsers block and the ones the OS hands out", () => {
    for (let i = 0; i < 500; i++) {
      for (const port of Object.values(gatePorts(worktree(`w${i}`), LOCAL))) {
        expect(port).toBeGreaterThanOrEqual(20000);
        expect(port).toBeLessThan(30000);
      }
    }
  });
});
