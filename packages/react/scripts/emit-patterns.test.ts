import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { emitPatterns } from "./emit-patterns.js";

const root = join(import.meta.dirname, "..");
const distPath = join(root, "dist", "patterns.json");

describe("emitPatterns (real-dist posture)", () => {
  it("writes dist/patterns.json: 31 patterns sorted by id, none blocked (D67, D99, D104)", () => {
    emitPatterns(root);
    const output = JSON.parse(readFileSync(distPath, "utf8"));

    expect(output.patterns.map((p: { id: string }) => p.id)).toEqual([
      "account-menu",
      "action-feedback",
      "active-filters",
      "announcer",
      "app-shell",
      "bulk-action-bar",
      "column-settings",
      "copyable-cell",
      "copyable-id",
      "cursor-pagination",
      "data-table",
      "date-range-filter",
      "destructive-confirm",
      "detail-drawer",
      "empty-state",
      "export-menu",
      "feedback-form",
      "filter-form",
      "filter-popover",
      "filter-toolbar",
      "form-feedback",
      "loading-table",
      "page-banner",
      "required-field",
      "reveal-once",
      "row-actions",
      "settings-form-row",
      "summary-tiles",
      "tabbed-workspace",
      "table-pagination",
      "table-toolbar",
    ]);
    // D169: hand-written presets say so, and nothing else does.
    expect(output.patterns.filter((p: { authored?: boolean }) => p.authored).map((p: { id: string }) => p.id)).toEqual([
      "active-filters",
      "app-shell",
      "column-settings",
      "date-range-filter",
      "export-menu",
      "filter-popover",
      "table-toolbar",
    ]);

    const dataTable = output.patterns.find((p: { id: string }) => p.id === "data-table");
    expect(dataTable.blocked).toBe(false);
    expect(dataTable.gaps).toEqual([]);
    expect(dataTable.preset).toContain("<Table");
    expect(dataTable.preset).toContain("<TableHeaderCell");

    const tablePagination = output.patterns.find((p: { id: string }) => p.id === "table-pagination");
    expect(tablePagination.blocked).toBe(false);
    expect(tablePagination.gaps).toEqual([]);
    expect(tablePagination.preset).toContain("<Pagination");
    // D115: the page-size label sits beside its select, so the row is one line high.
    expect(tablePagination.preset).toMatch(/<Field\s+controlWidth=\{80\}\s+label="Rows per page"\s+labelPosition="start"\s*>/);
    const cursorPagination = output.patterns.find((p: { id: string }) => p.id === "cursor-pagination");
    expect(cursorPagination.preset).toMatch(/<Field\s+controlWidth=\{80\}\s+label="Rows per page"\s+labelPosition="start"\s*>/);
    expect(cursorPagination.preset).not.toMatch(/align="end"/);

    // Unblocked by the Toast family (D64-D65); Drawer and Tabs are the arc's
    // remaining two gaps.
    const actionFeedback = output.patterns.find((p: { id: string }) => p.id === "action-feedback");
    expect(actionFeedback.blocked).toBe(false);
    expect(actionFeedback.gaps).toEqual([]);
    expect(actionFeedback.preset).toContain("<Toast");

    // D66 — unblocked without a Drawer component ever existing: a drawer is a
    // Dialog placement, so the pattern composes Dialog and the gap is removed
    // because the capability arrived, not because a named component did.
    const detailDrawer = output.patterns.find((p: { id: string }) => p.id === "detail-drawer");
    expect(detailDrawer.blocked).toBe(false);
    expect(detailDrawer.gaps).toEqual([]);
    expect(detailDrawer.preset).toContain("<Dialog");
    expect(detailDrawer.preset).toContain('placement="inline-end"');

    const tabbedWorkspace = output.patterns.find((p: { id: string }) => p.id === "tabbed-workspace");
    expect(tabbedWorkspace.blocked).toBe(false);
    expect(tabbedWorkspace.gaps).toEqual([]);
    expect(tabbedWorkspace.preset).toContain("<TabList");

    // The coverage arc's milestone (D59): the backlog was derived from what the
    // authored patterns declared, and it is now spent — every pattern composes
    // only components that exist. Note this is not the arc's completion
    // criterion, which is the retargeted eval's improvisation count; a pattern
    // set can be fully satisfied and still miss what a real screen needs.
    expect(output.patterns.filter((p: { gaps: string[] }) => p.gaps.length > 0)).toEqual([]);
    expect(output.patterns.every((p: { preset: string | null }) => p.preset !== null)).toBe(true);

    const destructiveConfirm = output.patterns.find((p: { id: string }) => p.id === "destructive-confirm");
    expect(destructiveConfirm.blocked).toBe(false);
    expect(destructiveConfirm.preset).toContain('variant="danger"');

    const filterToolbar = output.patterns.find((p: { id: string }) => p.id === "filter-toolbar");
    expect(filterToolbar.blocked).toBe(false);
    expect(filterToolbar.preset).toContain("<Toolbar>");

    const rowActions = output.patterns.find((p: { id: string }) => p.id === "row-actions");
    expect(rowActions.blocked).toBe(false);
    expect(rowActions.preset).toContain("<Menu");
    expect(rowActions.preset).toContain('variant="danger"');

    const bulkActionBar = output.patterns.find((p: { id: string }) => p.id === "bulk-action-bar");
    expect(bulkActionBar.blocked).toBe(false);
    expect(bulkActionBar.gaps).toEqual([]);
    expect(bulkActionBar.preset).toContain("<Toolbar");

    const emptyState = output.patterns.find((p: { id: string }) => p.id === "empty-state");
    expect(emptyState.blocked).toBe(false);
    expect(emptyState.gaps).toEqual([]);
    expect(emptyState.preset).toContain("<Panel");
    // D109: a column, and the headline and explanation each in their own element.
    expect(emptyState.preset).toMatch(/<Stack\s+align="start"\s+gap=\{8\}\s*>/);
    // D216: h2, which is right under a page's h1; the parameter has the other levels.
    expect(emptyState.preset).toMatch(/<Text\s+as="h2"\s+size=\{16\}\s+weight="medium"\s*>/);
    expect(emptyState.preset).toMatch(/<Text\s+tone="secondary"\s*>/);

    const feedbackForm = output.patterns.find((p: { id: string }) => p.id === "feedback-form");
    expect(feedbackForm.preset).toMatch(/<Stack\s+gap=\{24\}\s*>/);
    // Stretched, so the fields are full width; the button sits in a Toolbar row
    // at its own width (align="start" shrank the Textarea to its content).
    expect(feedbackForm.preset).toMatch(/<Toolbar>\s*<Button/);

    const summaryTiles = output.patterns.find((p: { id: string }) => p.id === "summary-tiles");
    expect(summaryTiles.blocked).toBe(false);
    expect(summaryTiles.gaps).toEqual([]);
    // D193: equal columns, and a figure that keeps its place when it changes.
    expect(summaryTiles.preset).toMatch(/<Grid\s+gap=\{16\}\s+minColumnWidth=\{200\}\s*>/);
    expect(summaryTiles.preset.match(/<Card\b/g)).toHaveLength(4);
    expect(summaryTiles.preset).toMatch(/className="psi-tabular"\s+size=\{24\}\s+weight="medium"/);

    // D118: the frame's page opens with its one PageHeading, before the page's content.
    const appShell = output.patterns.find((p: { id: string }) => p.id === "app-shell");
    expect(appShell.preset.match(/<PageHeading\b/g)).toHaveLength(1);
    expect(appShell.preset.indexOf("<PageHeading")).toBeLessThan(
      appShell.preset.indexOf("[the page; it scrolls on its own]"),
    );
  });

  it("double-emit is byte-identical", () => {
    emitPatterns(root);
    const first = readFileSync(distPath);
    emitPatterns(root);
    const second = readFileSync(distPath);
    expect(second.equals(first)).toBe(true);
  });

  it("package.json exports patterns.json alongside manifest.json (HAN-24)", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(pkg.exports["./manifest.json"]).toBe("./dist/manifest.json");
    expect(pkg.exports["./patterns.json"]).toBe("./dist/patterns.json");
  });
});
