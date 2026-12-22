import { describe, expect, it } from "vitest";
import { bundlePresetModule } from "./preset-module.js";
import { renderPreset, validatePatterns } from "./patterns.js";
import type { ManifestComponent, Pattern } from "./patterns.js";

// D169: a pattern whose preset is a hand-written module.

const from = (files: Record<string, string>) => (file: string) => {
  if (!(file in files)) throw new Error(`no ${file}`);
  return files[file];
};

describe("bundlePresetModule", () => {
  it("returns a module without siblings as written, imports sorted", () => {
    const a = `import { useState } from "react";\nimport { Tag, Button } from "@handamade/psi-react";\n\nexport const a = 1;\n`;
    expect(bundlePresetModule("a.tsx", from({ "a.tsx": a }))).toBe(
      `import { useState } from "react";\nimport { Button, Tag } from "@handamade/psi-react";\n\nexport const a = 1;\n`,
    );
  });

  it.each(["lodash", "../../src/index.js", "@handamade/psi-react/manifest.json"])("refuses an import from %s", (source) => {
    const a = `import { x } from "${source}";\n\nexport const a = x;\n`;
    expect(() => bundlePresetModule("a.tsx", from({ "a.tsx": a }))).toThrow(/may use only react and @handamade\/psi-react/);
  });

  it("writes a sibling in once, before what uses it, and merges the imports", () => {
    const files = {
      "a.tsx": `import { useRef, type RefObject } from "react";\nimport { Tag } from "@handamade/psi-react";\n\nexport const a = 1;\n`,
      "b.tsx": `import { a } from "./a.js";\n\nexport const b = a;\n`,
      "c.tsx": `import { useRef, useState } from "react";\nimport { Button } from "@handamade/psi-react";\nimport { a } from "./a.js";\nimport { b, type B } from "./b.js";\n\nexport const c = a + b;\n`,
    };
    expect(bundlePresetModule("c.tsx", from(files))).toBe(
      `import { useRef, useState, type RefObject } from "react";\nimport { Button, Tag } from "@handamade/psi-react";\n\nexport const a = 1;\n\nexport const b = a;\n\nexport const c = a + b;\n`,
    );
  });

  it("refuses an import it cannot merge, and a sibling that is not there", () => {
    expect(() => bundlePresetModule("a.tsx", from({ "a.tsx": `import * as Psi from "@handamade/psi-react";\n` }))).toThrow(
      /a\.tsx: only `import \{ … \} from "…";`/,
    );
    expect(() => bundlePresetModule("a.tsx", from({ "a.tsx": `import { b } from "./b.js";\n` }))).toThrow(/no b\.tsx/);
  });
});

describe("a pattern with a module (D169)", () => {
  const components: ManifestComponent[] = [
    { name: "Row", slots: [{ name: "body", accepts: {}, cardinality: "0..*" }], props: [] },
  ];
  const base = (edit: (p: Pattern) => void = () => {}): Pattern => {
    const p: Pattern = {
      id: "m", intent: "i", match: ["m"], parameters: [], content: { text: "Text" }, gaps: [], requires: [],
      inputs: [{ key: "items", type: "string[]" }],
      compose: { component: "Row", slots: { body: ["{content:text}"] } },
      module: "export function MPattern() {}\n",
    };
    edit(p);
    return p;
  };
  const validate = (p: Pattern) => () => validatePatterns([p], components, {});

  it("may list an input the tree does not bind, without a story value", () => {
    expect(validate(base())).not.toThrow();
    expect(validate(base((p) => { delete p.module; }))).toThrow(/needs a story value/);
  });

  it("ships the module as its preset", () => {
    expect(renderPreset(base(), components)).toBe("export function MPattern() {}\n");
  });

  it.each<[string, (p: Pattern) => void]>([
    ["parameters", (p) => { p.compose.props = { "aria-label": "{param:x}" }; p.parameters = [{ key: "x", ask: "?", options: [1], default: 1 }]; }],
    ["optional parts", (p) => { p.compose.slots!.body.push({ component: "Row", optional: "Sometimes." }); }],
    ["`when`", (p) => { p.compose.slots!.body.push({ component: "Row", when: "items" }); }],
  ])("may not have %s, which only the generator reads", (_what, edit) => {
    expect(validate(base(edit))).toThrow(/a pattern with a module takes no parameters, "optional" or "when"/);
  });
});
