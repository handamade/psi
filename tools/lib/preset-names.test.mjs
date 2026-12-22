import { describe, expect, it } from "vitest";
import { presetNames } from "./preset-names.mjs";

const PKG = "@handamade/psi-react";

describe("presetNames", () => {
  it("reads the tags of a bare JSX preset", () => {
    expect(presetNames("<Stack>\n  <Tag>a</Tag>\n  <Tag>b</Tag>\n</Stack>", PKG)).toEqual({ values: ["Stack", "Tag"], types: [] });
  });

  it("reads the imports of a module preset, and not its own components or type arguments (D169)", () => {
    const preset = [
      'import { useRef, type RefObject } from "react";',
      `import { Button, useToast, type ButtonProps } from "${PKG}";`,
      "const ref = useRef<HTMLDivElement>(null);",
      "export const A = () => <Mine><Button /></Mine>;",
    ].join("\n");
    expect(presetNames(preset, PKG)).toEqual({ values: ["Button", "useToast"], types: ["ButtonProps"] });
  });
});
