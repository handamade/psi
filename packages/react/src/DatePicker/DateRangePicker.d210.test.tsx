import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DateRangePicker } from "./DateRangePicker.js";
import type { DateRange, DateRangePickerProps } from "./DateRangePicker.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

const TODAY = "2026-12-24";
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name, hidden: true });
const [first, last] = [() => box("Start date"), () => box("End date")];
const [startTime, endTime] = [() => box("Start time"), () => box("End time")];
const button = () => screen.getByRole("button", { name: /^Choose dates/ });
const isOpen = () => button().getAttribute("aria-expanded") === "true";
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const status = () => document.querySelector("[data-psi-date-status]")!;
const setup = (props: DateRangePickerProps = {}) => {
  const onValueChange = vi.fn();
  const onProblemChange = vi.fn();
  render(<DateRangePicker aria-label="Period" locale="en-GB" today={TODAY} onValueChange={firstArgs(2, onValueChange)} onProblemChange={firstArgs(2, onProblemChange)} {...props} />);
  return { user: userEvent.setup(), onValueChange, onProblemChange };
};

describe("DateRangePicker time (D210)", () => {
  it("one day is the whole of it", async () => {
    const { user, onValueChange } = setup({ time: "second" });
    await user.type(first(), "24/12/2026");
    await user.tab();
    await user.type(last(), "24/12/2026");
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-24T00:00:00", end: "2026-12-24T23:59:59" }, null);
  });

  it("an end that is earlier on the same day is reversed", async () => {
    const { user, onValueChange } = setup({ time: "minute" });
    await user.type(first(), "24/12/2026 15:00");
    await user.type(last(), "24/12/2026 14:00");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-24T15:00", end: "2026-12-24T14:00" }, "reversed");
  });

  it("two presses give two days, one report, and stay open for the times", async () => {
    const { user, onValueChange } = setup({ time: "minute", fallbackTimes: { end: "00:00" } });
    await user.click(button());
    await user.click(day("2026-12-28"));
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(day("2026-12-21"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: "2026-12-21T00:00", end: "2026-12-28T00:00" }, null);
    expect(isOpen()).toBe(true);
    expect(day("2026-12-21")).toHaveFocus();
    expect(document.querySelector("[data-psi-calendar-status]")).toHaveTextContent("21 Dec 2026 – 28 Dec 2026");
    await user.clear(startTime());
    await user.type(startTime(), "09:15");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-21T09:15", end: "2026-12-28T00:00" }, null);
    await user.keyboard("{Enter}");
    expect(isOpen()).toBe(false);
  });

  it("the month on show stays that of the second press", async () => {
    const { user } = setup({ time: "minute" });
    await user.click(button());
    await user.click(day("2026-12-28"));
    await user.click(screen.getByRole("button", { name: "Next month", hidden: true }));
    await user.click(day("2027-01-04"));
    expect(day("2027-01-04")).toHaveFocus();
    expect(day("2027-01-04")).toHaveAttribute("tabindex", "0");
  });

  it("the times belong to the ends, whichever day is first", async () => {
    const { user, onValueChange } = setup({ time: "minute" });
    await user.click(button());
    await user.clear(startTime());
    await user.type(startTime(), "08:00");
    await user.clear(endTime());
    await user.type(endTime(), "18:00");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(day("2026-12-28"));
    await user.click(day("2026-12-21"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: "2026-12-21T08:00", end: "2026-12-28T18:00" }, null);
  });

  it("describes the button with both dates and times", () => {
    setup({ time: "minute", defaultValue: { start: "2026-12-21", end: "2026-12-24" } });
    expect(button()).toHaveAccessibleDescription("21 Dec 2026, 00:00 – 24 Dec 2026, 23:59");
  });
});

describe("DateRangePicker presets (D210)", () => {
  const presets: DateRangePickerProps["presets"] = [
    { label: "Today", value: (today) => ({ start: today, end: today }) },
    { label: "Last hour", value: (_, now) => ({ start: "2026-12-24T13:03:12", end: now }) },
    { label: "Christmas", value: { start: "2026-12-24", end: "2026-12-26" } },
  ];
  const press = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole("button", { name }));

  it("fills both, reports once, clears the problems and says it once", async () => {
    const { user, onValueChange, onProblemChange } = setup({ presets });
    await user.type(first(), "x");
    await user.type(last(), "y");
    await user.tab();
    expect(onProblemChange).toHaveBeenLastCalledWith("unreadable", "start");
    onValueChange.mockClear();
    await press(user, "Christmas");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: "2026-12-24", end: "2026-12-26" }, null);
    expect(onProblemChange).toHaveBeenLastCalledWith(null, null);
    expect(status()).toHaveTextContent("Christmas: 24 Dec 2026 – 26 Dec 2026");
    expect(screen.getByRole("button", { name: "Christmas" })).toHaveFocus();
    await press(user, "Today");
    expect(status().textContent).toBe("Today: 24 Dec 2026");
  });

  it("with a time, a day is the whole of it", async () => {
    const { user, onValueChange } = setup({ presets, time: "minute" });
    await press(user, "Today");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-24T00:00", end: "2026-12-24T23:59" }, null);
    expect(status()).toHaveTextContent("Today: 24 Dec 2026, 00:00 – 24 Dec 2026, 23:59");
  });

  it("the outer element is the group, with ref and attributes", () => {
    const ref = { current: null as HTMLDivElement | null };
    setup({ presets, ref, id: "period" });
    const group = screen.getByRole("group", { name: "Period" });
    expect(group).toHaveAttribute("data-psi-date-presets");
    expect(group).toHaveAttribute("id", "period");
    expect(ref.current).toBe(group);
    expect(screen.getAllByRole("group")).toHaveLength(1);
  });
});

describe("DateRangePicker: emptied from outside (D210)", () => {
  function App({ initial = { start: null, end: null } }: { initial?: DateRange }) {
    const [value, setValue] = useState<DateRange>(initial);
    return (
      <>
        <DateRangePicker aria-label="Period" locale="en-GB" today={TODAY} value={value} onValueChange={setValue} />
        <button onClick={() => setValue({ start: "", end: "" })}>Empty</button>
        <button onClick={() => setValue({ start: "", end: null })}>One</button>
        <button onClick={() => setValue({ ...value })}>Same</button>
      </>
    );
  }

  it.each(["Empty", "One"])("%s: a change of either end replaces the text of both", async (name) => {
    render(<App />);
    const user = userEvent.setup();
    await user.type(first(), "x");
    await user.type(last(), "y");
    await user.click(screen.getByText("Same"));
    expect([first().value, last().value]).toEqual(["x", "y"]);
    await user.click(screen.getByText(name));
    expect([first().value, last().value]).toEqual(["", ""]);
  });

  it("typing in one keeps what cannot be read in the other", async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.type(first(), "x");
    await user.type(last(), "24/12/2026");
    await user.tab();
    expect([first().value, last().value]).toEqual(["x", "24/12/2026"]);
  });
});
