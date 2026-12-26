import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PsiProvider, type DateRange } from "@handamade/psi-react";
import { DateRangeFilterPattern } from "./date-range-filter.js";

const ANY: DateRange = { start: null, end: null };

function setup(initial: DateRange = ANY) {
  const onPeriodChange = vi.fn();
  function Screen() {
    const [period, setPeriod] = useState(initial);
    return (
      <PsiProvider formats={{ locale: "en-GB" }}>
        <DateRangeFilterPattern
          period={period}
          onPeriodChange={(next, problem) => {
            onPeriodChange(next, problem);
            setPeriod(next);
          }}
        />
        <button onClick={() => setPeriod(ANY)}>Clear filters</button>
      </PsiProvider>
    );
  }
  render(<Screen />);
  return onPeriodChange;
}
const start = () => screen.getByRole("textbox", { name: /Start date/ });
const end = () => screen.getByRole("textbox", { name: /End date/ });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("DateRangeFilterPattern (D228)", () => {
  it("is a group named by its label", () => {
    setup();
    expect(screen.getByRole("group", { name: "Period" })).toContainElement(start());
  });

  it("reports an open end as no limit", async () => {
    const onPeriodChange = setup();
    await userEvent.type(start(), "06/11/2026");
    expect(onPeriodChange).toHaveBeenLastCalledWith({ start: "2026-11-06", end: null }, null);
  });

  it("fills both ends from a quick choice, across the end of a month", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 2, 3, 12) });
    try {
      const onPeriodChange = setup();
      for (const [name, from, to] of [
        ["Today", "2026-03-03", "2026-03-03"],
        ["Yesterday", "2026-03-02", "2026-03-02"],
        ["Last 7 days", "2026-02-25", "2026-03-03"],
      ]) {
        await press(name);
        expect(onPeriodChange).toHaveBeenLastCalledWith({ start: from, end: to }, null);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("says what is wrong once the field is left, and reports it with the problem", async () => {
    const onPeriodChange = setup({ start: "2026-11-06", end: null });
    await userEvent.type(end(), "05/11/2026");
    expect(onPeriodChange).toHaveBeenLastCalledWith({ start: "2026-11-06", end: "2026-11-05" }, "reversed");
    expect(screen.queryByText("The end is before the start.")).toBeNull();
    await userEvent.tab();
    expect(await screen.findByText("The end is before the start.")).toBeInTheDocument();
  });

  it("lets the app empty a date that cannot be read, more than once", async () => {
    const onPeriodChange = setup();
    for (let round = 0; round < 2; round++) {
      await userEvent.type(start(), "31/02/2026");
      await userEvent.tab();
      expect(onPeriodChange).toHaveBeenLastCalledWith({ start: "", end: "" }, "unreadable");
      expect(await screen.findByText("Enter a real date: day, month and year.")).toBeInTheDocument();
      await press("Clear filters");
      expect(start()).toHaveValue("");
      expect(screen.queryByText(/^Enter a real date/)).toBeNull();
    }
  });
});
