import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PsiProvider } from "@handamade/psi-react";
import type { TypedTable } from "../types";
import { Sparkline } from "./Sparkline";

const table = (partial: boolean, values: (number | null)[] = [100000, 110000, 105000, 120000]): TypedTable => ({
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "spend", kind: "money", currency: "EUR" },
  ],
  rows: values.map((spend, i) => ({ month: `2026-0${i === values.length - 1 ? 6 : i + 1}`, spend })),
  ...(partial ? { partial: { rows: [values.length - 1], current: values.length - 1 } } : {}),
});

const props = { label: "Spend", x: "month", y: "spend", locale: "en-GB" } as const;

describe("Sparkline", () => {
  it("is named from its first and last values, and says when the last is partial", () => {
    render(<Sparkline {...props} data={table(true)} />);
    expect(screen.getByRole("img", { name: "Spend, from €1,000.00 in Jan 2026 to €1,200.00 in Jun 2026 (so far)" })).toBeInTheDocument();
  });

  it("omits the suffix when the last row is complete", () => {
    render(<Sparkline {...props} data={table(false)} />);
    expect(screen.getByRole("img", { name: "Spend, from €1,000.00 in Jan 2026 to €1,200.00 in Jun 2026" })).toBeInTheDocument();
  });

  it("draws a muted line and a filled series-1 dot on the latest point", () => {
    render(<Sparkline {...props} data={table(false)} />);
    const line = document.querySelector("path.line");
    expect(line).toHaveClass("stroke", "muted");
    const dot = document.querySelector("path.marker");
    expect(dot).toHaveClass("fill", "s1");
    expect(document.querySelector("path.hollow")).toBeNull();
  });

  it("draws a hollow dot when the latest point is partial", () => {
    render(<Sparkline {...props} data={table(true)} />);
    const dot = document.querySelector("path.hollow");
    expect(dot).toHaveClass("stroke", "s1");
    expect(document.querySelector("path.marker")).toBeNull();
  });

  it("says there is no data, and draws nothing, when no row has a value", () => {
    render(<Sparkline {...props} data={table(false, [null, null])} />);
    expect(screen.getByRole("img", { name: "Spend, no data" })).toBeInTheDocument();
    expect(document.querySelector("path")).toBeNull();
  });

  it("names the current period while it has no value (D187)", () => {
    render(<Sparkline {...props} data={table(true, [100000, 110000, null])} />);
    expect(screen.getByRole("img", { name: "Spend, from €1,000.00 in Jan 2026 to €1,100.00 in Feb 2026, no value yet for Jun 2026" })).toBeInTheDocument();
  });

  it("takes the provider's words and locale (D187)", () => {
    const words = {
      charts: {
        trendLabel: ({ label, from, to }: { label: string; from: string; to: string }) => `${label}: ${from} bis ${to}`,
        noTrendLabel: (label: string) => `${label}: keine Daten`,
        noValueLabel: (time: string) => `${time} fehlt noch`,
      },
    };
    const { rerender } = render(<PsiProvider words={words} formats={{ locale: "de" }}><Sparkline {...props} locale={undefined} data={table(true, [100000, 110000, null])} /></PsiProvider>);
    expect(screen.getByRole("img").getAttribute("aria-label")!.replace(/\u00a0/g, " ")).toBe("Spend: 1.000,00 € bis 1.100,00 €, Juni 2026 fehlt noch");
    rerender(<PsiProvider words={words}><Sparkline {...props} data={table(false, [null])} /></PsiProvider>);
    expect(screen.getByRole("img", { name: "Spend: keine Daten" })).toBeInTheDocument();
  });

  it("leaves out a value that is not finite (D187)", () => {
    render(<Sparkline {...props} data={table(false, [100000, NaN, 120000])} />);
    expect(document.body.innerHTML).not.toContain("NaN");
    expect(document.querySelector("path.line")!.getAttribute("d")!.match(/M/g)).toHaveLength(2);
  });
});
