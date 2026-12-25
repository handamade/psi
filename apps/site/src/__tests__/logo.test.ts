import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolved } from "../lib/tokens";

const file = (path: string) => readFileSync(join(__dirname, "../../..", path), "utf8");
const shapes = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
const accent = (theme: "light" | "dark") => resolved(theme).tokens.fgAccent.hex;

/** A file on its own cannot read a token, so the logo files repeat the accent (D217). */
describe("the logo files", () => {
  const icon = file("site/public/favicon.svg");
  const logo = file("storybook/public/psi-logo.svg");

  it("have the accent of light, and the tab icon that of dark where the system is dark", () => {
    expect(icon.match(/#[0-9a-f]{6}/g)).toEqual([accent("light"), accent("dark")]);
    expect(icon).toContain("prefers-color-scheme:dark");
    expect(logo.match(/#[0-9a-f]{6}/g)).toEqual([accent("light")]);
  });

  it("draw one logo, the tab icon its first letter", () => {
    expect(shapes(logo)[0]).toContain(shapes(icon)[0]);
    expect(file("storybook/public/favicon.svg")).toBe(icon);
  });
});
