import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TypedTable } from "../types";
import { Stat } from "./Stat";

const table = (now: number, before: number): TypedTable => ({
  columns: [
    { key: "total", kind: "money", currency: "EUR" },
    { key: "previous", kind: "money", currency: "EUR" },
  ],
  rows: [{ total: now, previous: before }],
});

const props = { label: "Spending", field: "total", locale: "en-GB" } as const;

describe("Stat", () => {
  it("shows the label and the figure from row 0", () => {
    render(<Stat {...props} data={table(234000, 222000)} />);
    expect(screen.getByText("Spending")).toBeInTheDocument();
    expect(screen.getByText("€2,340.00")).toBeInTheDocument();
  });

  it("is bad news when spending rises, with the signed difference, percent and label", () => {
    render(<Stat {...props} data={table(234000, 222000)} compare="previous" goodDirection="down" />);
    const delta = screen.getByText(/vs previous period/);
    expect(delta).toHaveAttribute("data-tone", "bad");
    expect(delta).toHaveTextContent("▲ +€120.00 (+5.4%) vs previous period");
    const arrow = screen.getByText("▲");
    expect(arrow).toHaveAttribute("aria-hidden", "true");
  });

  it("is good news when income rises", () => {
    render(<Stat {...props} data={table(234000, 222000)} compare="previous" />);
    expect(screen.getByText(/vs previous period/)).toHaveAttribute("data-tone", "good");
  });

  it("uses a true minus and a down arrow for a fall", () => {
    render(<Stat {...props} data={table(210000, 222000)} compare="previous" compareLabel="vs May" />);
    const delta = screen.getByText(/vs May/);
    expect(delta).toHaveAttribute("data-tone", "bad");
    expect(delta).toHaveTextContent("▼ −€120.00 (−5.4%) vs May");
  });

  it("is neutral, with an equals arrow, when nothing changed", () => {
    render(<Stat {...props} data={table(222000, 222000)} compare="previous" />);
    const delta = screen.getByText(/vs previous period/);
    expect(delta).toHaveAttribute("data-tone", "neutral");
    expect(delta).toHaveTextContent("= €0.00 (0.0%) vs previous period");
  });

  it("leaves the percent out when the comparison is zero", () => {
    render(<Stat {...props} data={table(234000, 0)} compare="previous" />);
    const delta = screen.getByText(/vs previous period/);
    expect(delta).toHaveTextContent("▲ +€2,340.00 vs previous period");
    expect(delta.textContent).not.toContain("%");
  });

  it("draws no change without compare", () => {
    render(<Stat {...props} data={table(234000, 222000)} />);
    expect(document.querySelector("[data-tone]")).toBeNull();
    expect(screen.queryByText(/vs previous period/)).toBeNull();
  });
});
