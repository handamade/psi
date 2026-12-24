import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PsiProvider } from "@handamade/psi-react";
import type { TypedTable } from "../types";
import { Stat } from "./Stat";

const table = (now: number, before: number): TypedTable => ({
  columns: [
    { key: "total", kind: "money", currency: "EUR" },
    { key: "previous", kind: "money", currency: "EUR" },
  ],
  rows: [{ total: now, previous: before }],
});

afterEach(() => vi.restoreAllMocks());

const props = { label: "Spending", field: "total", locale: "en-GB" } as const;

describe("Stat", () => {
  it("drops an attribute it does not list, as its page and the MCP's check say (D205)", () => {
    const { container } = render(<Stat {...props} data={table(1, 1)} {...{ "data-test": "x", "aria-live": "polite", title: "y" }} />);
    expect(container.querySelector("[data-test], [aria-live], [title]")).toBeNull();
  });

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

  it("is neutral when the change rounds to zero at display precision (float noise)", () => {
    const pct: TypedTable = {
      columns: [
        { key: "rate", kind: "percent" },
        { key: "before", kind: "percent" },
      ],
      // (0.1 + 0.2) - 0.3 is 5.6e-17, which "0.0%" cannot show
      rows: [{ rate: 0.1 + 0.2, before: 0.3 }],
    };
    render(<Stat {...props} label="Rate" field="rate" data={pct} compare="before" />);
    const delta = screen.getByText(/vs previous period/);
    expect(delta).toHaveAttribute("data-tone", "neutral");
    expect(delta).toHaveTextContent("= 0.0% (0.0%) vs previous period");
  });

  it("throws for an unknown compare column, as for an unknown field", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Stat {...props} data={table(234000, 222000)} compare="nope" />)).toThrow(/"nope"/);
  });

  it("throws at render for a money column without a currency, even when its cells are empty", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const blank: TypedTable = { columns: [{ key: "total", kind: "money" }], rows: [{ total: null }] };
    expect(() => render(<Stat {...props} data={blank} />)).toThrow(/"total" has no currency/);
  });

  it("draws no change without compare", () => {
    render(<Stat {...props} data={table(234000, 222000)} />);
    expect(document.querySelector("[data-tone]")).toBeNull();
    expect(screen.queryByText(/vs previous period/)).toBeNull();
  });

  it("is a group named by its label (D187)", () => {
    render(<Stat {...props} data={table(234000, 222000)} />);
    expect(screen.getByRole("group", { name: "Spending" })).toHaveTextContent("€2,340.00");
  });

  it("a change its column cannot show is neutral, to the column's own places (D187)", () => {
    const rate = (now: number, decimals: number): TypedTable => ({
      columns: [{ key: "now", kind: "rate", decimals }, { key: "before", kind: "rate", decimals }],
      rows: [{ now, before: 1.0845 }],
    });
    const { rerender } = render(<Stat {...props} field="now" data={rate(1.08452, 4)} compare="before" />);
    expect(screen.getByText(/vs previous period/)).toHaveTextContent("= 0.0000 (0.0%)");
    rerender(<Stat {...props} field="now" data={rate(1.08452, 5)} compare="before" />);
    expect(screen.getByText(/vs previous period/)).toHaveAttribute("data-tone", "good");
    expect(screen.getByText(/vs previous period/)).toHaveTextContent("▲ +0.00002 (0.0%)");
  });

  it("a figure that is not finite is an en dash, with no change (D187)", () => {
    render(<Stat {...props} data={table(NaN, 100)} compare="previous" />);
    expect(screen.getByRole("group")).toHaveTextContent(/^Spending–$/);
  });

  it("takes the provider's compareLabel, and its own prop wins (D187)", () => {
    const app = (compareLabel?: string) => <PsiProvider words={{ charts: { compareLabel: "ggü. Vorperiode" } }}><Stat {...props} data={table(2, 1)} compare="previous" compareLabel={compareLabel} /></PsiProvider>;
    const { rerender } = render(app());
    expect(screen.getByText(/ggü. Vorperiode/)).toBeInTheDocument();
    rerender(app("vs May"));
    expect(screen.getByText(/vs May/)).toBeInTheDocument();
  });
});
