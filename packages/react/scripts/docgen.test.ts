import { describe, expect, it } from "vitest";
import { escapeCell, keysSection, normaliseDefault, propsTable, withoutTrace } from "./docgen.js";

describe("withoutTrace (D208)", () => {
  it("drops a decision number that stands in brackets, alone or last in them", () => {
    expect(withoutTrace("A group (D88). More.", "x")).toBe("A group. More.");
    expect(withoutTrace("A group (D88, D102) of (D124).", "x")).toBe("A group of.");
    expect(withoutTrace("Kept (its own words, D134), and on.", "x")).toBe("Kept (its own words), and on.");
    expect(withoutTrace("Sent on (the default; D49).", "x")).toBe("Sent on (the default).");
  });

  it("leaves everything else in brackets", () => {
    expect(withoutTrace("A 3D view (24px, WCAG 2.5.8) of ID3.", "x")).toBe("A 3D view (24px, WCAG 2.5.8) of ID3.");
  });

  it("stops on a number that is part of a sentence, and says where", () => {
    expect(() => withoutTrace("Since D131 the arrows wrap.", "Tab")).toThrow(/Tab.*D131/s);
    expect(() => withoutTrace("Asks (D62, extending D50/D53).", "Table")).toThrow(/Table/);
  });
});

describe("normaliseDefault (D166, shared by D208)", () => {
  it("unquotes a string and reads a number", () => {
    expect(normaliseDefault('"Clear"')).toBe("Clear");
    expect(normaliseDefault("32")).toBe(32);
    expect(normaliseDefault(32)).toBe(32);
    expect(normaliseDefault("neutral")).toBe("neutral");
    expect(normaliseDefault("false")).toBe(false);
    expect(normaliseDefault(undefined)).toBeNull();
    // Declared in both halves of a union.
    expect(normaliseDefault("32\n32")).toBe(32);
  });

  it("reads a JSDoc tag's first value when words follow a quoted one", () => {
    expect(normaliseDefault('"12 / 280 characters", and "3 characters over"')).toBe('"12 / 280 characters", and "3 characters over"');
    expect(normaliseDefault("(page) => `Page ${page}`")).toBe("(page) => `Page ${page}`");
  });
});

describe("the tables (D208)", () => {
  it("escapes a cell", () => {
    expect(escapeCell('"a" | "b"\n  c')).toBe('"a" \\| "b" c');
    expect(escapeCell(null)).toBe("—");
  });

  it("writes one row for each prop", () => {
    expect(propsTable([{ name: "open", type: "boolean", required: true, default: null, description: "Shown." }])).toBe(
      "| Prop | Type | Default | Required | Description |\n|---|---|---|---|---|\n| `open` | `boolean` | — | yes | Shown. |",
    );
  });

  it("draws no keys table without keys, and no section without either", () => {
    expect(keysSection({ keyboard: [], notes: "Decorative (D53)." }, "Divider")).toBe("## Keyboard & assistive tech\n\nDecorative.");
    expect(keysSection({ keyboard: [] }, "Divider")).toBe("");
    expect(keysSection(undefined, "Divider")).toBe("");
    expect(keysSection({ keyboard: [{ keys: "Esc", behavior: "Closes." }], notes: "N." }, "Menu")).toBe(
      "## Keyboard & assistive tech\n\n| Keys | Behavior |\n|---|---|\n| Esc | Closes. |\n\nN.",
    );
  });
});
