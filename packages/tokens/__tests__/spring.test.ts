import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guidance } from "../src/guidance.js";
import { springPosition, springToLinear } from "../src/scales/spring.js";
import { durationScale, easings, motionPresets, pressGive, springs } from "../src/scales/motion.js";
import { emitPressGiveCSS, emitScaleVarsCSS, emitSpringSupportCSS, emitUtilitiesCSS } from "../scripts/emit-utilities.js";
import { checkOverrideScopes } from "../src/scope-gate.js";
import { componentVars } from "../src/components/registry.js";
import { lightTheme } from "../src/themes/light.js";

const stops = (easing: string) => easing.slice("linear(".length, -1).split(", ").map(Number);

describe("springToLinear (D229)", () => {
  const spring = springToLinear({ stiffness: 420, damping: 29.4 });

  it("passes its target by about 4% and settles in about 345ms", () => {
    expect(spring.overshoot).toBeGreaterThan(0.035);
    expect(spring.overshoot).toBeLessThan(0.045);
    expect(Math.abs(spring.settleMs - 345)).toBeLessThanOrEqual(3);
  });

  it("starts at 0, ends at 1 and stays within 0.4% of the true curve between its stops", () => {
    const at = stops(spring.easing);
    expect(at[0]).toBe(0);
    expect(at.at(-1)).toBe(1);
    // The last piece closes the 0.5% the spring still lacks when it counts as settled.
    for (let ms = 0; ms < spring.settleMs * (1 - 1 / (at.length - 1)); ms++) {
      const x = (ms / spring.settleMs) * (at.length - 1);
      const i = Math.floor(x);
      const drawn = at[i] + (at[i + 1] - at[i]) * (x - i);
      expect(Math.abs(drawn - springPosition({ stiffness: 420, damping: 29.4 }, ms / 1000))).toBeLessThan(0.004);
    }
  });

  it("knows a spring that never passes its target, and refuses one that never lands", () => {
    expect(springToLinear({ stiffness: 400, damping: 40 }).overshoot).toBe(0);
    expect(springToLinear({ stiffness: 400, damping: 60 }).overshoot).toBe(0);
    expect(() => springToLinear({ stiffness: 420, damping: 0 })).toThrow(/spring/);
    expect(() => springToLinear({ stiffness: 420, damping: 0.1 })).toThrow(/settle/);
  });
});

describe("the spring in the tokens (D229)", () => {
  it("is worked out, not typed, and its preset is the step nearest to its settle time", () => {
    const { easing, settleMs } = springToLinear(springs.spring);
    expect(easings.spring).toBe(easing);
    expect(motionPresets.settle).toMatchObject({ duration: 350, ease: "spring" });
    const nearest = durationScale.reduce<number>((a, b) => (Math.abs(b - settleMs) < Math.abs(a - settleMs) ? b : a), 0);
    expect(motionPresets.settle.duration).toBe(nearest);
  });

  it("is described as it is, in guidance.json and in llms.txt", () => {
    const { settleMs, overshoot } = springToLinear(springs.spring);
    const says = `passes its target by ${Math.round(overshoot * 100)}% and settles in ${settleMs}ms`;
    expect(guidance.motion.spring.note).toContain(says);
    expect(readFileSync(new URL("../llms.txt", import.meta.url), "utf8")).toContain(says);
  });

  it("is a plain curve where linear() is unknown, or the whole transition would be dropped", () => {
    const css = emitScaleVarsCSS();
    expect(css).toContain("--psi-ease-spring: var(--psi-ease-soft);");
    expect(css).not.toContain("linear(");
    expect(emitSpringSupportCSS()).toContain("@supports (transition-timing-function: linear(0, 1))");
    expect(emitSpringSupportCSS()).toContain("@layer psi.base");
    expect(emitSpringSupportCSS()).toContain(`--psi-ease-spring: ${easings.spring};`);
  });
});

describe("the press token (D229)", () => {
  it("is registered as a length, so a bare 0 on an element is 0px", () => {
    expect(emitPressGiveCSS()).toMatch(/^@property --psi-press-give \{\s+syntax: "<length>";\s+inherits: true;\s+initial-value: 0px;/);
  });

  it("is 2px, and 0px under reduced motion on the page and on every nested theme", () => {
    expect(pressGive).toBe(2);
    expect(emitScaleVarsCSS()).toContain("--psi-press-give: 2px;");
    const reduced = emitUtilitiesCSS().split("@media (prefers-reduced-motion: reduce)")[1];
    expect(reduced).toContain(":root, [data-psi-theme] { --psi-press-give: 0px; }");
  });

  it("is a px length from 0px to 4px in a theme", () => {
    const check = (value: string) => checkOverrideScopes({ "press-give": value }, componentVars, lightTheme);
    for (const ok of ["0px", "1.5px", "4px"]) expect(check(ok)).toEqual([]);
    for (const bad of ["0", "5px", "-1px", "0.1rem", "2", "calc(1px + 1px)"]) {
      expect(check(bad), bad).toMatchObject([{ group: "press-give", token: bad }]);
    }
  });
});
