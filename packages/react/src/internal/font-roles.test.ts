import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** D195. A part takes its face from a text style, which reads the font role at
 * :root. A rule that reads the role itself would follow a nested theme, and the
 * text beside it would not (D139). The faces are read back in a browser, by
 * apps/storybook/vr/fonts.interaction.spec.ts. */
const src = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(src, file), "utf8");
const modules = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".module.css"));

describe("font roles in component CSS (D195)", () => {
  it("no rule reads a font role after its font", () => {
    expect(modules.length).toBeGreaterThan(40);
    for (const file of modules) {
      for (const [, body] of read(file).matchAll(/\{([^{}]*)\}/g)) {
        expect(body, file).not.toMatch(/(^|[\s;])font:[^;]*;[^]*font-family:\s*var\(--psi-font-/);
      }
    }
  });

  it("each title reads its component's own token", () => {
    expect(read("Dialog/dialog.module.css")).toMatch(/\.title \{[^}]*font: var\(--psi-dialog-title-font\);/);
    expect(read("internal/message/message.module.css")).toMatch(/\.title \{[^}]*font: var\(--_psi-message-title-font\);/);
    expect(read("Banner/banner.module.css")).toMatch(/--_psi-message-title-font: var\(--psi-banner-title-font\);/);
    expect(read("InlineAlert/inline-alert.module.css")).toMatch(/--_psi-message-title-font: var\(--psi-inline-alert-title-font\);/);
  });
});
