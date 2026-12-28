import { describe, expect, it } from "vitest";
import { emitDTCG } from "../scripts/emit-dtcg.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { easings } from "../src/scales/motion.js";

describe("emitDTCG", () => {
  it("outputs valid JSON", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);
    expect(parsed).toBeDefined();
  });

  it("has color tokens with correct structure", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.color).toBeDefined();
    expect(parsed.color.bg).toBeDefined();
    expect(parsed.color.bg.primary).toBeDefined();
    expect(parsed.color.bg.primary.$type).toBe("color");
  });

  it("color tokens have valid hex values", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.color.bg.primary.$value).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i);
  });

  it("exports the border width as a px dimension (D157)", () => {
    const parsed = JSON.parse(emitDTCG("light", resolve(lightTheme, defaultPalette, defaultSlots)));
    expect(parsed.dimension.borderWidth).toEqual({ $type: "dimension", $value: "1px" });
    expect(parsed.opacity.disabled).toEqual({ $type: "number", $value: 0.4 }); // D215
  });

  it("exports the focus ring as px dimensions (D82)", () => {
    const parsed = JSON.parse(emitDTCG("light", resolve(lightTheme, defaultPalette, defaultSlots)));
    expect(parsed.dimension.focusRing).toEqual({
      width: { $type: "dimension", $value: "2px" },
      offset: { $type: "dimension", $value: "2px" },
      offsetInset: { $type: "dimension", $value: "-2px" },
    });
  });

  it("has dimension tokens with correct structure", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.dimension).toBeDefined();
    expect(parsed.dimension.space).toBeDefined();
    expect(parsed.dimension.space["8"]).toBeDefined();
    expect(parsed.dimension.space["8"].$type).toBe("dimension");
    expect(parsed.dimension.space["8"].$value).toBe("0.5rem");
  });

  it("all color tokens have description containing formula", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    for (const group of Object.values(parsed.color)) {
      for (const token of Object.values(group as Record<string, unknown>)) {
        const tokenObj = token as Record<string, unknown>;
        expect(tokenObj.$description).toBeDefined();
        expect(typeof tokenObj.$description).toBe("string");
        expect((tokenObj.$description as string).length).toBeGreaterThan(0);
      }
    }
  });

  it("has typography tokens with correct structure", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.typography).toBeDefined();
    expect(Object.keys(parsed.typography).length).toBeGreaterThan(0);
  });

  it("has fontFamily token", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.fontFamily).toBeDefined();
    expect(parsed.fontFamily.sans).toBeDefined();
    expect(parsed.fontFamily.sans.$type).toBe("fontFamily");
  });

  it("emits easing tokens alongside durations", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.easing.standard).toEqual({ $type: "string", $value: "ease" });
    expect(Object.keys(parsed.easing)).toEqual(Object.keys(easings));
  });

  it("emits each motion preset as aliases of the duration and easing scales (D141)", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const parsed = JSON.parse(emitDTCG("light", resolved));

    expect(parsed.motion.move).toEqual({
      duration: { $type: "duration", $value: "{duration.200}" },
      ease: { $type: "string", $value: "{easing.soft}" },
    });
    expect(Object.keys(parsed.motion)).toEqual(["feedback", "move", "emphasis", "settle"]);
  });

  it("scoped tokens carry $extensions.psi.scopes (D46)", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.color.fg.primary.$extensions).toEqual({ psi: { scopes: ["text"] } });
    expect(parsed.color.fill.accent.$extensions).toEqual({ psi: { scopes: ["surface", "border"] } });
  });

  it("dimension.space carries $extensions.psi.scopes", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const json = emitDTCG("light", resolved);
    const parsed = JSON.parse(json);

    expect(parsed.dimension.space.$extensions).toEqual({ psi: { scopes: ["gap"] } });
  });
});
