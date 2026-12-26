import { describe, expect, it } from "vitest";

import { runCheck } from "../src/check/rules.js";
import { loadTestIndex } from "./test-index.js";

const index = await loadTestIndex();
const presets = index.patterns.filter((p) => p.preset !== null);
const pascal = (id: string) => id.split("-").map((w) => `${w[0].toUpperCase()}${w.slice(1)}`).join("");

describe("every pattern preset passes check (D143)", () => {
  it("has presets to check", () => {
    expect(presets.length).toBeGreaterThanOrEqual(20);
  });

  const sources = presets.flatMap((p) => [
    [p.id, p.preset as string] as const,
    ...(p.presetWithOptional ? [[`${p.id} with every optional part`, p.presetWithOptional] as const] : []),
  ]);
  it.each(sources)("%s has no findings", (_id, preset) => {
    const findings = runCheck(preset, index).findings.map((f) => `${f.line}:${f.column} ${f.rule} ${f.message}`);
    expect(findings).toEqual([]);
  });

  it("renders exactly the eighteen stateful patterns as components named after their id, suffixed Pattern", () => {
    const stateful = presets.filter((p) => (p.state?.length ?? 0) + (p.inputs?.length ?? 0) > 0);
    expect(stateful.map((p) => p.id).sort()).toEqual([
      "account-menu",
      "active-filters",
      "app-shell",
      "column-settings",
      "copyable-cell",
      "copyable-id",
      "cursor-pagination",
      "data-table",
      "date-range-filter",
      "destructive-confirm",
      "detail-drawer",
      "export-menu",
      "filter-popover",
      "reveal-once",
      "row-actions",
      "tabbed-workspace",
      "table-pagination",
      "table-toolbar",
    ]);
    for (const p of stateful) expect(p.preset).toContain(`export function ${pascal(p.id)}Pattern(`);
  });
});

describe("destructive-confirm agrees with the Dialog page (D145)", () => {
  const preset = index.patterns.find((p) => p.id === "destructive-confirm")!.preset!;
  const page = index.docs.components.dialog.markdown;

  it("is a consequential confirmation: no close button or backdrop, Escape cancels", () => {
    expect(preset).toContain("dismissible={false}");
    expect(preset).toMatch(/closeOnEscape(=\{true\})?\b/);
    expect(page).toContain("dismissible={false}");
    expect(page).toMatch(/closeOnEscape\n/);
  });

  it("starts focus on Cancel, the way out that destroys nothing (D177)", () => {
    expect(preset).toContain("initialFocus={cancel}");
    expect(preset).toMatch(/<Button[^>]*ref=\{cancel\}[^>]*>Cancel<\/Button>/);
  });

  it("states the consequence in the body, and names it for a screen reader, whose focus is on Cancel (D177)", () => {
    for (const code of [preset, page]) {
      expect(code).toContain("const consequenceId = useId();");
      expect(code).toMatch(/aria-describedby=\{consequenceId\}/);
      expect(code).toMatch(/<Text id=\{consequenceId\}>/);
    }
    // Not the small grey `description`: it is the sentence that matters most.
    expect(preset).not.toMatch(/ description="/);
  });

  it("lists its optional parts, and keeps the plain preset free of them (D177)", () => {
    const pattern = index.patterns.find((p) => p.id === "destructive-confirm")!;
    expect(preset).not.toMatch(/Textarea|Checkbox|InlineAlert/);
    expect(pattern.presetWithOptional).toMatch(/\{refused && <InlineAlert role="alert"/);
    expect(index.docs.patterns["destructive-confirm"]).toContain("## Preset with every optional part");
  });

  it("says how a repeated result is announced again, in both dialog patterns (D177)", () => {
    expect(index.docs.patterns["destructive-confirm"]).toContain("Set `refused` back to false when the person tries again");
    expect(index.docs.patterns["reveal-once"]).toContain("Set copyStatus back to an empty string");
  });

  it("gives Cancel the neutral variant, as the page's example does", () => {
    expect(preset).toMatch(/<Button[^>]*variant="neutral"[^>]*>Cancel<\/Button>/);
    expect(page).toMatch(/<Button variant="neutral"[^\n]*\n\s*Cancel/);
    expect(preset).not.toContain('variant="ghost"');
  });
});
