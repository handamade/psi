import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Calendar } from "./Calendar.js";
import type { CalendarProps } from "./Calendar.js";

const HOLIDAYS: Record<string, string> = { "2026-12-25": "Bank holiday" };
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const line = () => document.querySelector("[data-psi-calendar-reason]");
const setup = (props: CalendarProps = {}) =>
  render(<Calendar locale="en-GB" today="2026-12-24" isDateUnavailable={(date) => HOLIDAYS[date]} {...props} />);

describe("Calendar: why a day is off (D210)", () => {
  it("is in the day's name, and only there", () => {
    setup();
    expect(day("2026-12-25")).toHaveAccessibleName(/^Friday,? 25 December 2026, Bank holiday$/);
    expect(day("2026-12-25")).toHaveAttribute("aria-disabled", "true");
    expect(day("2026-12-24")).not.toHaveAttribute("aria-disabled");
    expect(line()).toHaveAttribute("aria-hidden", "true");
  });

  it("shows under the days for the keyboard's day, and the pointer's before it", async () => {
    setup();
    const user = userEvent.setup();
    expect(line()).toBeEmptyDOMElement();
    day("2026-12-24").focus();
    await user.keyboard("{ArrowRight}");
    expect(line()).toHaveTextContent("Bank holiday: 25 Dec 2026");
    fireEvent.pointerEnter(day("2026-12-23"));
    expect(line()).toBeEmptyDOMElement();
    fireEvent.pointerLeave(document.querySelector("[role=grid]")!);
    expect(line()).toHaveTextContent("Bank holiday: 25 Dec 2026");
  });

  it("a press goes to the day and chooses nothing", async () => {
    const onValueChange = vi.fn();
    setup({ onValueChange });
    // No focus and no hover, as from a finger in Safari.
    fireEvent.click(day("2026-12-25"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(line()).toHaveTextContent("Bank holiday: 25 Dec 2026");
  });

  it("true is off with no line, and an empty reason is on", () => {
    setup({ isDateUnavailable: (date) => (date === "2026-12-25" ? true : date === "2026-12-26" ? "" : null) });
    expect(day("2026-12-25")).toHaveAttribute("aria-disabled", "true");
    expect(day("2026-12-26")).not.toHaveAttribute("aria-disabled");
    expect(line()).toBeNull();
  });

  it("keeps the line's room in a month without one", async () => {
    const { getByRole } = setup();
    await userEvent.click(getByRole("button", { name: "Next month" }));
    expect(line()).toBeInTheDocument();
    expect(line()).toBeEmptyDOMElement();
  });
});
