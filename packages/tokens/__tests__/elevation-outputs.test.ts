import { describe, expect, it } from "vitest";
import { emitDTCG } from "../scripts/emit-dtcg.js";
import { emitResolvedJSON } from "../scripts/emit-json.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { uiSdkTokenMap, uiSdkLeftAlone } from "../src/bridges/ui-sdk.js";
import { guidance } from "../src/guidance.js";

const resolved = () => resolve(lightTheme, defaultPalette, defaultSlots);

describe("elevation outputs (D161)", () => {
  it("puts the light and the levels in the resolved JSON's scales", () => {
    const j = JSON.parse(emitResolvedJSON("light", resolved(), "light"));
    expect(j.scales.elevation.light).toEqual({ x: 0.5, y: 1 });
    expect(Object.keys(j.scales.elevation.levels)).toEqual(["raised", "overlay", "modal"]);
  });

  it("files the shadow colours under color.shadow in DTCG", () => {
    const d = JSON.parse(emitDTCG("light", resolved()));
    expect(Object.keys(d.color.shadow).sort()).toEqual(["ambient", "highlight", "key"]);
    expect(d.color.misc?.["shadow-key"]).toBeUndefined();
  });

  it("writes each level as a composite DTCG shadow at the default light", () => {
    const d = JSON.parse(emitDTCG("light", resolved()));
    expect(d.shadow.raised.$type).toBe("shadow");
    expect(d.shadow.raised.$value).toEqual([
      { color: "{color.shadow.highlight}", offsetX: "0.5px", offsetY: "1px", blur: "0px", spread: "0px", inset: true },
      { color: "{color.shadow.key}", offsetX: "0.5px", offsetY: "1px", blur: "2px", spread: "0px" },
      { color: "{color.shadow.ambient}", offsetX: "1px", offsetY: "2px", blur: "8px", spread: "0px" },
    ]);
    expect(d.shadow.modal.$value[2]).toEqual({ color: "{color.shadow.ambient}", offsetX: "8px", offsetY: "16px", blur: "48px", spread: "0px" });
  });

  it("maps UI SDK's shadow to the overlay level", () => {
    expect(uiSdkTokenMap.shadow).toBe("var(--psi-shadow-overlay)");
    expect(uiSdkLeftAlone).not.toContain("shadow");
  });

  it("documents the levels in the guidance", () => {
    expect(Object.keys(guidance.elevation.levels)).toEqual(["flat", "raised", "overlay", "modal"]);
    expect(guidance.elevation.light).toMatch(/--psi-light-x/);
  });
});
