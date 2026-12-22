import { useRef, useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@handamade/psi-react";
import { ActiveFiltersPattern } from "./active-filters.js";

const ALL = [
  { id: "status", label: "Status = Pending" },
  { id: "date", label: "Submitted: last 7 days" },
  { id: "owner", label: "Owner: me" },
];

/** A screen that loads: results are null from the removal until `load()`. */
function setup(count: number, { locked = [] as string[] } = {}) {
  let load: (words: string) => void = () => {};
  function Screen() {
    const [filters, setFilters] = useState(ALL.slice(0, count));
    const [results, setResults] = useState<string | null>("50 results");
    const tableRef = useRef<HTMLDivElement>(null);
    load = setResults;
    const apply = (next: typeof ALL) => {
      const kept = filters.filter((f) => next.includes(f) || locked.includes(f.id));
      if (kept.length === filters.length) return;
      setFilters(kept);
      setResults(null);
    };
    return (
      <ToastProvider>
        <button type="button">Find</button>
        <ActiveFiltersPattern
          filters={filters}
          onRemove={(id) => apply(filters.filter((f) => f.id !== id))}
          onClear={() => apply([])}
          results={results}
          tableRef={tableRef}
        />
        <div ref={tableRef} role="region" aria-label="Payments" tabIndex={0} />
      </ToastProvider>
    );
  }
  render(<Screen />);
  return { load: (words: string) => act(() => load(words)) };
}
const said = () => [...document.querySelectorAll("[data-psi-announcement]")].map((n) => n.textContent);
const remove = (label: string) => screen.getByRole("button", { name: `Remove ${label}` });

describe("ActiveFiltersPattern (D169)", () => {
  it("renders nothing with no filter in force", () => {
    setup(0);
    expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
  });

  it("names the group, and offers Clear all from two filters on", async () => {
    setup(2);
    expect(screen.getByRole("group", { name: "Active filters" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear all" })).toBeInTheDocument();
    await userEvent.click(remove("Status = Pending"));
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
    expect(remove("Submitted: last 7 days")).toBeInTheDocument();
  });

  it("moves focus to the table when the last tag goes, and not before", async () => {
    setup(2);
    await userEvent.click(remove("Status = Pending"));
    await waitFor(() => expect(remove("Submitted: last 7 days")).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("region", { name: "Payments" })).toHaveFocus());
  });

  it("moves focus to the table on Clear all", async () => {
    setup(3);
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByRole("region", { name: "Payments" })).toHaveFocus();
  });

  it("says what happened once, after the results load", async () => {
    const { load } = setup(3);
    await userEvent.click(remove("Status = Pending"));
    expect(said()).toEqual([]);
    load("42 results");
    expect(said()).toEqual(["Filter removed. 42 results"]);
    load("43 results");
    expect(said()).toEqual(["Filter removed. 42 results"]);
  });

  it("makes one announcement of two quick removals, and of Clear all", async () => {
    const { load } = setup(3);
    await userEvent.click(remove("Status = Pending"));
    await userEvent.click(remove("Owner: me"));
    load("90 results");
    expect(said()).toEqual(["Filters removed. 90 results"]);
  });

  it("says that all filters went", async () => {
    const { load } = setup(2);
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    load("99 results");
    expect(said()).toEqual(["Filters cleared. 99 results"]);
  });

  it("claims nothing while the filter is still there", async () => {
    const { load } = setup(2, { locked: ["status"] });
    await userEvent.click(remove("Status = Pending"));
    load("50 results, updated");
    expect(said()).toEqual([]);
  });

  it("still speaks a later removal after one that was refused", async () => {
    const { load } = setup(3, { locked: ["status"] });
    await userEvent.click(remove("Status = Pending"));
    await userEvent.click(remove("Owner: me"));
    load("60 results");
    expect(said()).toEqual(["Filter removed. 60 results"]);
  });

  it("does not say that all filters went when one stayed", async () => {
    const { load } = setup(3, { locked: ["status"] });
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    load("70 results");
    expect(said()).toEqual(["Filters removed. 70 results"]);
  });

  it("counts a filter once when its button is pressed twice", async () => {
    const onRemove = vi.fn();
    const props = { onRemove, onClear: () => {}, results: "50 results", tableRef: { current: null } };
    const view = (filters: typeof ALL) => (
      <ToastProvider>
        <ActiveFiltersPattern filters={filters} {...props} />
      </ToastProvider>
    );
    const { rerender } = render(view(ALL));
    await userEvent.dblClick(remove("Status = Pending"));
    expect(onRemove).toHaveBeenCalledTimes(2);
    rerender(view(ALL.slice(1)));
    expect(said()).toEqual(["Filter removed. 50 results"]);
  });
});
