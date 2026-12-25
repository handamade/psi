import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DatePicker } from "./DatePicker.js";
import type { DatePickerProps } from "./DatePicker.js";
import { DateRangePicker } from "./DateRangePicker.js";
import type { DateRange, DateRangePickerProps } from "./DateRangePicker.js";

/** The text beside the problem, and why a problem shows or goes (D210). */
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name, hidden: true });
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const open = () => screen.getByRole("button", { name: /^Choose dates?/ });

const single = (props: DatePickerProps = {}) => {
  const [onValueChange, onProblemChange] = [vi.fn(), vi.fn()];
  const all = { "aria-label": "Date", locale: "en-GB", today: "2026-12-24", onValueChange, onProblemChange };
  const { rerender } = render(<form><DatePicker {...all} {...props} /></form>);
  return { user: userEvent.setup(), onValueChange, onProblemChange, again: (next: DatePickerProps) => rerender(<form><DatePicker {...all} {...props} {...next} /></form>) };
};
const range = (props: DateRangePickerProps = {}) => {
  const [onValueChange, onProblemChange] = [vi.fn(), vi.fn()];
  const all = { "aria-label": "Period", locale: "en-GB", today: "2026-12-24", onValueChange, onProblemChange };
  const { rerender } = render(<form><DateRangePicker {...all} {...props} /></form>);
  return { user: userEvent.setup(), onValueChange, onProblemChange, again: (next: DateRangePickerProps) => rerender(<form><DateRangePicker {...all} {...props} {...next} /></form>) };
};

describe("DatePicker onValueChange: the text", () => {
  it("is what stands in the field: typed, finished and chosen", async () => {
    const { user, onValueChange } = single();
    await user.type(box("Date"), "2");
    expect(onValueChange.mock.calls).toEqual([[null, "unreadable", "2"]]);
    await user.type(box("Date"), "4/12/26");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24", null, "24/12/2026");
    await user.click(open());
    await user.click(day("2026-12-16"));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-16", null, "16/12/2026");
  });
});

describe("DatePicker onProblemChange: the reason", () => {
  it("left, entered and typed", async () => {
    const { user, onProblemChange } = single();
    await user.type(box("Date"), "a");
    await user.tab();
    await user.clear(box("Date"));
    await user.type(box("Date"), "b{Enter}");
    await user.tab();
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "left"], [null, "typed"], ["unreadable", "entered"]]);
  });

  it("left, when Alt and Down goes on to the calendar", async () => {
    const { user, onProblemChange } = single();
    await user.type(box("Date"), "a{Alt>}{ArrowDown}{/Alt}");
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "left"]]);
  });

  it("picked, for a day, a time and a quick choice", async () => {
    const { user, onProblemChange } = single({
      defaultValue: "2026-12-25T09:00",
      time: "minute",
      max: "2026-12-24T12:00",
      presets: [{ label: "Late", value: "2026-12-25T10:00" }],
    });
    expect(onProblemChange.mock.calls).toEqual([["too-late", "set"]]);
    await user.click(open());
    await user.click(day("2026-12-16"));
    await user.click(screen.getByRole("button", { name: "Late" }));
    expect(onProblemChange.mock.calls.slice(1)).toEqual([[null, "picked"], ["too-late", "picked"]]);
  });

  it("picked, for a time that is too late on its day", async () => {
    const { user, onProblemChange } = single({ defaultValue: "2026-12-24T09:00", time: "minute", max: "2026-12-24T12:00" });
    await user.click(open());
    await user.clear(box("Time"));
    await user.type(box("Time"), "15:00");
    expect(onProblemChange.mock.calls).toEqual([["too-late", "picked"]]);
  });

  it("a two-digit year is no problem once the field is left, though it was one in onBlur", async () => {
    let problem: string | null = null;
    const atBlur: Array<string | null> = [];
    const { user, onProblemChange } = single({ onValueChange: (_, now) => void (problem = now), onBlur: () => atBlur.push(problem) });
    await user.type(box("Date"), "24/12/26");
    await user.tab();
    expect(atBlur).toEqual(["unreadable"]);
    expect(problem).toBeNull();
    expect(onProblemChange).not.toHaveBeenCalled();
  });

  it("typed, for a field filled in without the focus, and left, for one that is disabled", async () => {
    const { user, onProblemChange, again } = single();
    fireEvent.change(box("Date"), { target: { value: "abc" } });
    await user.clear(box("Date"));
    await user.type(box("Date"), "x");
    again({ disabled: true });
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "typed"], [null, "typed"], ["unreadable", "left"]]);
  });

  it("entered, also when the app moves the focus at Enter", async () => {
    const { user, onProblemChange } = single({ onKeyDown: (event) => void (event.key === "Enter" && event.currentTarget.blur()) });
    await user.type(box("Date"), "x{Enter}");
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "entered"]]);
  });

  it("cleared", async () => {
    const { user, onProblemChange } = single({ clearable: true });
    await user.type(box("Date"), "a{Enter}");
    await user.click(screen.getByRole("button", { name: /^Clear/ }));
    expect(onProblemChange).toHaveBeenLastCalledWith(null, "cleared");
  });

  it("set, for a value, a limit and a form reset", async () => {
    const { user, onProblemChange, again } = single({ defaultValue: "2026-12-24" });
    await user.type(box("Date"), "{Enter}");
    again({ max: "2026-12-20" });
    again({});
    expect(onProblemChange.mock.calls).toEqual([["too-late", "set"], [null, "set"]]);
    await user.clear(box("Date"));
    await user.type(box("Date"), "x{Enter}");
    act(() => document.querySelector("form")!.reset());
    await vi.waitFor(() => expect(onProblemChange).toHaveBeenLastCalledWith(null, "set"));
  });
});

describe("DateRangePicker onValueChange: the texts", () => {
  it("has both, the one that cannot be read too", async () => {
    const { user, onValueChange } = range({ defaultValue: { start: "2026-12-01", end: null } });
    await user.type(box("End date"), "x");
    expect(onValueChange.mock.calls).toEqual([[{ start: "2026-12-01", end: null }, "unreadable", { start: "01/12/2026", end: "x" }]]);
  });

  it("every edit of either is heard on the box, which has no onChange", async () => {
    const texts: string[] = [];
    const { user } = range({
      onInput: (event) => {
        const input = event.target as HTMLInputElement;
        texts.push(`${input.matches("[data-psi-date-start]") ? "start" : "end"} ${input.value}`);
      },
    });
    await user.type(box("Start date"), "ab");
    await user.type(box("End date"), "c");
    expect(texts).toEqual(["start a", "start ab", "end c"]);
  });
});

describe("DateRangePicker onProblemChange: the reason", () => {
  it.each([
    ["not without quick choices", undefined, []],
    ["with them, and it is neither field", [], [false]],
  ])("onInput hears a time in the panel: %s", async (_, presets, expected) => {
    const heard: boolean[] = [];
    const { user } = range({
      time: "minute",
      presets,
      defaultValue: { start: "2026-12-01T09:00", end: "2026-12-02T09:00" },
      onInput: (event) => heard.push((event.target as HTMLElement).matches("[data-psi-date-start], [data-psi-date-end]")),
    });
    await user.click(open());
    await user.type(box("Start time"), "1");
    expect(heard).toEqual(expected);
  });

  it("comes after the field", async () => {
    const { user, onProblemChange } = range();
    await user.type(box("Start date"), "a");
    await user.tab();
    await user.type(box("End date"), "b{Enter}");
    // The start's problem goes first, and the end's is the next to tell.
    await user.clear(box("Start date"));
    expect(onProblemChange.mock.calls).toEqual([
      ["unreadable", "start", "left"],
      ["unreadable", "end", "typed"],
    ]);
  });

  it("left, for a start that is after the end once it is finished", async () => {
    const { user, onProblemChange } = range({ defaultValue: { start: null, end: "2026-12-10" } });
    await user.type(box("Start date"), "24/12/2026");
    expect(onProblemChange).not.toHaveBeenCalled();
    await user.tab();
    expect(onProblemChange.mock.calls).toEqual([["reversed", "end", "left"]]);
  });

  it("picked, cleared and set", async () => {
    const { user, onProblemChange, again } = range({ clearable: true, presets: [{ label: "Backwards", value: { start: "2026-12-24", end: "2026-12-20" } }] });
    await user.click(screen.getByRole("button", { name: "Backwards" }));
    await user.click(screen.getByRole("button", { name: /^Clear/ }));
    again({ value: { start: "2026-12-24", end: "2026-12-20" } });
    expect(onProblemChange.mock.calls).toEqual([
      ["reversed", "end", "picked"],
      [null, null, "cleared"],
      ["reversed", "end", "set"],
    ]);
  });

  it("set, for a form reset", async () => {
    const { user, onProblemChange } = range();
    await user.type(box("Start date"), "x{Enter}");
    act(() => document.querySelector("form")!.reset());
    await vi.waitFor(() => expect(onProblemChange).toHaveBeenLastCalledWith(null, null, "set"));
  });

  it("is the reader's own in a controlled field", async () => {
    const onProblemChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState<DateRange>({ start: null, end: null });
      return <DateRangePicker aria-label="Period" locale="en-GB" max="2026-12-20" value={value} onValueChange={setValue} onProblemChange={onProblemChange} />;
    }
    render(<Controlled />);
    const user = userEvent.setup();
    await user.type(box("Start date"), "24/12/2026");
    await user.tab();
    await user.type(box("Start date"), "{Backspace}");
    expect(onProblemChange.mock.calls).toEqual([["too-late", "start", "left"], ["unreadable", "start", "typed"]]);
  });
});
