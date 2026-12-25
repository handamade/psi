import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { DatePicker } from "./DatePicker.js";
import type { DatePickerProps } from "./DatePicker.js";
import { DateRangePicker } from "./DateRangePicker.js";
import type { DateRange, DateRangePickerProps } from "./DateRangePicker.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

/** How the field, the panel and the quick choices keep out of each other's way (D210). */
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name, hidden: true });
const button = () => screen.getByRole("button", { name: /^Choose dates?/ });
const isOpen = () => button().getAttribute("aria-expanded") === "true";
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const single = (props: DatePickerProps) => <DatePicker aria-label="Date" locale="en-GB" today="2026-12-24" {...props} />;
const range = (props: DateRangePickerProps) => <DateRangePicker aria-label="Period" locale="en-GB" today="2026-12-24" {...props} />;
const retype = async (user: ReturnType<typeof userEvent.setup>, name: string, text: string) => {
  await user.clear(box(name));
  await user.type(box(name), text);
};

afterEach(() => vi.restoreAllMocks());

describe("a prop that comes later", () => {
  it.each<[string, DatePickerProps]>([
    ["time", { time: "minute" }],
    ["presets", { presets: [{ label: "Today", value: "2026-12-24" }] }],
  ])("%s keeps a bad date from being submitted", (_, later) => {
    const props = { max: "2026-12-20", defaultValue: "2026-12-24" };
    const { rerender } = render(<form>{single(props)}</form>);
    expect(document.querySelector("form")!.checkValidity()).toBe(false);
    rerender(<form>{single({ ...props, ...later })}</form>);
    expect(document.querySelector("form")!.checkValidity()).toBe(false);
  });

  it("the same on a range", () => {
    const props = { max: "2026-12-20", defaultValue: { start: "2026-12-01", end: "2026-12-24" } };
    const { rerender } = render(<form>{range(props)}</form>);
    rerender(<form>{range({ ...props, time: "minute" })}</form>);
    expect(document.querySelector("form")!.checkValidity()).toBe(false);
  });

  it("an empty list of choices holds their place, so the field keeps the focus", () => {
    const { rerender } = render(single({ presets: [] }));
    box("Date").focus();
    expect(screen.queryByRole("group")).toBeNull();
    rerender(single({ presets: [{ label: "Today", value: "2026-12-24" }] }));
    expect(box("Date")).toHaveFocus();
  });
});

describe("a time that the reader did not give is inside the limits", () => {
  it("from a value", () => {
    render(single({ time: "minute", min: "2026-12-24T09:00", defaultValue: "2026-12-24" }));
    expect(box("Date")).toHaveValue("24/12/2026 09:00");
    expect(box("Date")).not.toHaveAttribute("aria-invalid");
  });

  it("from a quick choice", async () => {
    const onValueChange = vi.fn();
    render(range({ time: "minute", max: "2026-12-24T14:03", onValueChange: firstArgs(2, onValueChange), presets: [{ label: "Today", value: (today) => ({ start: today, end: today }) }] }));
    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-24T00:00", end: "2026-12-24T14:03" }, null);
  });

  it("and one that is given is not moved", () => {
    render(single({ time: "minute", min: "2026-12-24T09:00", defaultValue: "2026-12-24T08:00" }));
    expect(box("Date")).toHaveValue("24/12/2026 08:00");
  });

  it("a `fallbackTime` that is none has a message", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(single({ time: "minute", fallbackTime: "9:00", defaultValue: "2026-12-24" }));
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/DatePicker: "9:00" is not a time/));
  });
});

describe("the panel's time", () => {
  it.each([false, true])("leaves text that cannot be read in the other field (controlled: %s)", async (controlled) => {
    const reported = vi.fn();
    const initial: DateRange = { start: null, end: "2026-12-24T17:00" };
    function App() {
      const [value, setValue] = useState(initial);
      return range({
        time: "minute",
        onValueChange: (next, problem) => {
          reported(next, problem);
          setValue(next);
        },
        ...(controlled ? { value } : { defaultValue: initial }),
      });
    }
    const user = userEvent.setup();
    render(<App />);
    await user.type(box("Start date"), "24/13/2026 10:00");
    await user.click(button());
    await retype(user, "End time", "11:30");
    expect(box("Start date")).toHaveValue("24/13/2026 10:00");
    expect(box("End date")).toHaveValue("24/12/2026 11:30");
    expect(reported).toHaveBeenLastCalledWith({ start: null, end: "2026-12-24T11:30" }, "unreadable");
  });

  it("one that cannot be read goes with the panel", async () => {
    const user = userEvent.setup();
    render(single({ time: "minute", defaultValue: "2026-12-24T10:00" }));
    await user.click(button());
    await retype(user, "Time", "14:0");
    await user.keyboard("{Escape}");
    await user.click(button());
    expect(box("Time")).toHaveValue("10:00");
    expect(box("Time")).not.toHaveAttribute("aria-invalid");
  });

  it("Escape does not finish it", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(single({ time: "second", defaultValue: "2026-12-24T10:00:00", onValueChange: firstArgs(2, onValueChange) }));
    await user.click(button());
    await retype(user, "Time", "14:03");
    await user.keyboard("{Escape}");
    expect(isOpen()).toBe(false);
    expect(button()).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(box("Date")).toHaveValue("24/12/2026 10:00:00");
  });

  it("Enter closes at once after a problem that was on show", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(single({ time: "second", defaultValue: "2026-12-24T10:00:00", onValueChange: firstArgs(2, onValueChange) }));
    await user.click(button());
    await retype(user, "Time", "14:0");
    await user.tab();
    expect(box("Time")).toHaveAttribute("aria-invalid", "true");
    await user.click(box("Time"));
    await user.type(box("Time"), "3{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24T14:03:00", null);
    expect(isOpen()).toBe(false);
  });

  it("is that of a date typed after it", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(single({ time: "minute", onValueChange: firstArgs(2, onValueChange) }));
    await user.click(button());
    await retype(user, "Time", "09:30");
    await user.type(box("Date"), "24/12/2026");
    await user.click(box("Time"));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24T09:30", null);
  });

  it("and on a range, each end's own", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(range({ time: "minute", onValueChange: firstArgs(2, onValueChange) }));
    await user.click(button());
    await retype(user, "End time", "18:30");
    await user.type(box("End date"), "24/12/2026");
    await user.click(box("End time"));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: null, end: "2026-12-24T18:30" }, null);
  });
});

describe("what is said", () => {
  it.each([undefined, "minute"] as const)("closing says nothing about the next choice (time: %s)", async (time) => {
    const say = vi.fn();
    const user = userEvent.setup();
    render(<PsiProvider onAnnounce={say}>{range({ time })}</PsiProvider>);
    await user.click(button());
    await user.click(day("2026-12-10"));
    expect(say).toHaveBeenLastCalledWith("Choose the end date", expect.anything());
    await user.click(day("2026-12-12"));
    if (time) await user.click(screen.getByRole("button", { name: "Done" }));
    expect(isOpen()).toBe(false);
    expect(say.mock.calls.map(([line]) => line)).not.toContain("Choose the start date");
  });

  it("a quick choice after the calendar was open is said once", async () => {
    const say = vi.fn();
    const user = userEvent.setup();
    render(
      <PsiProvider onAnnounce={say}>
        {range({ defaultValue: { start: "2026-12-01", end: null }, presets: [{ label: "Today", value: (today) => ({ start: today, end: today }) }] })}
      </PsiProvider>,
    );
    await user.click(button());
    await user.keyboard("{Escape}");
    say.mockClear();
    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(say.mock.calls.map(([line]) => line)).toEqual(["Today: 24 Dec 2026"]);
  });
});

it("native handlers of a range hear its quick choices", async () => {
  const user = userEvent.setup();
  const heard = { onKeyDown: vi.fn(), onBlur: vi.fn(), onMouseDown: vi.fn() };
  render(range({ presets: [{ label: "Today", value: { start: null, end: null } }], ...heard }));
  await user.click(screen.getByRole("button", { name: "Today" }));
  expect(heard.onMouseDown).toHaveBeenCalledOnce();
  await user.keyboard("a");
  expect(heard.onKeyDown).toHaveBeenCalledOnce();
  await user.tab();
  expect(heard.onBlur).toHaveBeenCalledOnce();
});
