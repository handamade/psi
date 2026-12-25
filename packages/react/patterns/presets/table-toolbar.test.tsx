import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "@handamade/psi-react";
import { TableToolbarPattern } from "./table-toolbar.js";

const setup = (filters: { id: string; label: string }[]) =>
  render(
    <ToastProvider>
      <TableToolbarPattern
        filters={filters}
        onRemoveFilter={() => {}}
        onClearFilters={() => {}}
        results="3 results"
        tableRef={createRef<HTMLDivElement>()}
        formats={["CSV"]}
        onExport={() => Promise.reject(new Error("Too many rows to export."))}
        columns={[{ id: "payee", label: "Payee" }]}
        layout={null}
        onLayoutChange={() => {}}
      />
    </ToastProvider>,
  );

describe("TableToolbarPattern (D169)", () => {
  it("puts the tags first, then Export, then Columns", () => {
    setup([{ id: "a", label: "Status = Pending" }, { id: "b", label: "Owner: me" }]);
    expect(screen.getAllByRole("button").map((b) => b.textContent || b.closest("[data-psi-tag]")?.textContent)).toEqual([
      "Status = Pending", "Owner: me", "Clear all", "Export", "Columns",
    ]);
  });

  it("keeps Export and Columns when no filter is in force", () => {
    setup([]);
    expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Columns" })).toBeInTheDocument();
  });

  it("shows a refusal after the row, not inside it", async () => {
    setup([{ id: "a", label: "Status = Pending" }]);
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "CSV", hidden: true }));
    // The toast region has an empty alert of its own.
    const alert = (await screen.findByText("Too many rows to export.")).closest<HTMLElement>("[role=alert]")!;
    const row = screen.getByRole("group", { name: "Active filters" }).parentElement!;
    expect(row.contains(alert)).toBe(false);
    expect(row.nextElementSibling).toBe(alert);
  });
});
