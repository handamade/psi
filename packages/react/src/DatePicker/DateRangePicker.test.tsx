import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { DateRangePicker } from "./DateRangePicker.js";
import type { DateRangePickerProps } from "./DateRangePicker.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

const TODAY = "2026-12-24";
const first = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Start date" });
const last = () => screen.getByRole<HTMLInputElement>("textbox", { name: "End date" });
const button = () => screen.getByRole("button", { name: /^Choose dates/ });
const panel = () => document.querySelector<HTMLElement>("[data-psi-popover]")!;
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const chosen = () => Array.from(document.querySelectorAll<HTMLElement>("[aria-selected]"), (el) => el.dataset.date!.slice(-2));
const task = () => act(() => new Promise<void>((done) => setTimeout(done, 5)));
const setup = (props: DateRangePickerProps = {}) => {
  const onValueChange = vi.fn();
  const onProblemChange = vi.fn();
  const all = { "aria-label": "Period", locale: "en-GB", today: TODAY, onValueChange: firstArgs(2, onValueChange), onProblemChange: firstArgs(2, onProblemChange), ...props };
  const view = render(<DateRangePicker {...all} />);
  return { user: userEvent.setup(), onValueChange, onProblemChange, rerender: (more: DateRangePickerProps) => view.rerender(<DateRangePicker {...all} {...more} />) };
};

describe("DateRangePicker (D203)", () => {
  it("is a named group of two fields, each reported with the other", async () => {
    const { user, onValueChange } = setup();
    expect(screen.getByRole("group", { name: "Period" })).toContainElement(first());
    await user.type(first(), "01/12/2026");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-01", end: null }, null);
    await user.tab();
    expect(last()).toHaveFocus();
    await user.type(last(), "24/12/26");
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-01", end: "2026-12-24" }, null);
    expect(last()).toHaveValue("24/12/2026");
  });

  it("says when the end is before the start, on the end, once both are typed", async () => {
    const { user, onValueChange, onProblemChange } = setup({ defaultValue: { start: "2026-12-10", end: null } });
    await user.type(last(), "01/12/2026");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-10", end: "2026-12-01" }, "reversed");
    expect(onProblemChange).not.toHaveBeenCalled();
    await user.tab();
    expect(onProblemChange).toHaveBeenLastCalledWith("reversed", "end");
    expect(last()).toHaveAttribute("aria-invalid", "true");
    expect(first()).not.toHaveAttribute("aria-invalid");
    expect(last().validationMessage).not.toBe("");
    // Solved from the other side.
    await user.clear(first());
    expect(onProblemChange).toHaveBeenLastCalledWith(null, null);
    expect(last().validationMessage).toBe("");
  });

  it("names the field a problem is in", async () => {
    const { user, onProblemChange } = setup({ min: "2026-12-01" });
    await user.type(first(), "01/11/2026");
    await user.tab();
    expect(onProblemChange).toHaveBeenLastCalledWith("too-early", "start");
  });

  it("takes two presses, in either order, shows the days between, and reports once", async () => {
    const { user, onValueChange } = setup();
    await user.click(button());
    expect(panel()).toHaveTextContent("Choose the start date");
    expect(screen.getByRole("grid")).toHaveAttribute("aria-multiselectable", "true");
    await user.click(day("2026-12-15"));
    expect(panel()).toHaveTextContent("Choose the end date");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.hover(day("2026-12-12"));
    expect(chosen()).toEqual(["12", "13", "14", "15"]);
    await user.click(day("2026-12-12"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: "2026-12-12", end: "2026-12-15" }, null);
    expect(first()).toHaveValue("12/12/2026");
    expect(last()).toHaveValue("15/12/2026");
    expect(button()).toHaveFocus();
    expect(button()).toHaveAccessibleDescription(/12 Dec 2026 – 15 Dec 2026/);
  });

  it("works by the keyboard, and one day is a range", async () => {
    const { user, onValueChange } = setup();
    await user.click(button());
    await user.keyboard("{Enter}{ArrowRight}");
    expect(chosen()).toEqual(["24", "25"]);
    await user.keyboard("{ArrowLeft}{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: TODAY, end: TODAY }, null);
  });

  it("closed in between, it keeps the old range", async () => {
    const { user, onValueChange } = setup({ defaultValue: { start: "2026-12-01", end: "2026-12-03" } });
    await user.click(button());
    expect(chosen()).toEqual(["01", "02", "03"]);
    expect(day("2026-12-01")).toHaveAccessibleName(/Start date$/);
    expect(day("2026-12-03")).toHaveAccessibleName(/End date$/);
    await user.click(day("2026-12-15"));
    expect(chosen()).toEqual(["15"]);
    await user.keyboard("{Escape}");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(button());
    expect(chosen()).toEqual(["01", "02", "03"]);
  });

  it("with one end typed, one press completes it", async () => {
    const { user, onValueChange } = setup({ defaultValue: { start: null, end: "2026-12-20" } });
    await user.click(button());
    expect(panel()).toHaveTextContent("Choose the start date");
    await user.click(day("2026-12-18"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: "2026-12-18", end: "2026-12-20" }, null);
  });

  it("goes over switched-off days, and does not end on one", async () => {
    const { user, onValueChange } = setup({ isDateUnavailable: (_, weekday) => weekday === 0 || weekday === 6 });
    await user.click(button());
    await user.click(day("2026-12-25"));
    await user.click(day("2026-12-26"));
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(day("2026-12-28"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: "2026-12-25", end: "2026-12-28" }, null);
  });

  it("controlled: follows `value`", async () => {
    const { user, rerender } = setup({ value: { start: "2026-12-01", end: "2026-12-03" } });
    await user.click(button());
    await user.click(day("2026-12-15"));
    await user.click(day("2026-12-16"));
    expect(first()).toHaveValue("01/12/2026");
    rerender({ value: { start: null, end: null } });
    expect(first()).toHaveValue("");
  });

  it("clears both with one report", async () => {
    const { user, onValueChange } = setup({ clearable: true, defaultValue: { start: "2026-12-01", end: "2026-12-03" } });
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: null, end: null }, null);
    expect(first()).toHaveFocus();
  });

  it("submits both dates and resets them with one report", async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <form>
        <DateRangePicker aria-label="Period" locale="en-GB" today={TODAY} startName="from" endName="to" onValueChange={firstArgs(2, onValueChange)} defaultValue={{ start: "2026-12-01", end: "2026-12-03" }} />
      </form>,
    );
    const form = container.querySelector("form")!;
    const user = userEvent.setup();
    await user.clear(first());
    await user.clear(last());
    expect(Object.fromEntries(new FormData(form))).toEqual({ from: "", to: "" });
    onValueChange.mockClear();
    act(() => form.reset());
    await task();
    expect(Object.fromEntries(new FormData(form))).toEqual({ from: "2026-12-01", to: "2026-12-03" });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: "2026-12-01", end: "2026-12-03" }, null);
  });

  it("in a Field it is a group with the label and the message", async () => {
    render(
      <Field label="Period" error="Choose a period" required>
        <DateRangePicker locale="en-GB" today={TODAY} />
      </Field>,
    );
    const group = screen.getByRole("group", { name: /^Period/ });
    expect(group).toHaveAccessibleDescription("Choose a period");
    expect(first()).toBeInvalid();
    expect(last()).toBeRequired();
    expect(button()).toHaveAccessibleName(/^Choose dates Period/);
    await userEvent.click(screen.getByText("Period"));
    expect(first()).toHaveFocus();
  });

  it("is off when disabled or read only", () => {
    const { rerender } = setup({ disabled: true });
    expect(first()).toBeDisabled();
    expect(button()).toBeDisabled();
    rerender({ disabled: false, readOnly: true });
    expect(last()).toHaveAttribute("readonly");
    expect(button()).toBeDisabled();
  });

  it("takes its words from the provider", async () => {
    render(
      <PsiProvider words={{ DateRangePicker: { startLabel: "Von", endLabel: "Bis", openLabel: "Zeitraum wählen", startHint: "Ersten Tag wählen" } }}>
        <DateRangePicker aria-label="Zeitraum" locale="de" today={TODAY} />
      </PsiProvider>,
    );
    expect(screen.getByRole("textbox", { name: "Von" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Zeitraum wählen Zeitraum" }));
    expect(panel()).toHaveTextContent("Ersten Tag wählen");
  });
});

describe("DateRangePicker: after a review (D203)", () => {
  it("does not mark a start that is being corrected", async () => {
    const { user, onProblemChange } = setup();
    await user.type(first(), "10/12/2026");
    await user.type(last(), "01/12/2026{Tab}");
    expect(onProblemChange).toHaveBeenLastCalledWith("reversed", "end");
    await user.click(first());
    await user.keyboard("{End}{Backspace}");
    expect(first()).not.toHaveAttribute("aria-invalid");
    expect(onProblemChange).not.toHaveBeenCalledWith("unreadable", "start");
    await user.keyboard("6{Tab}");
    expect(onProblemChange).toHaveBeenLastCalledWith("reversed", "end");
  });

  it("solves a reversed end with a two-digit year", async () => {
    const { user, onValueChange } = setup();
    await user.type(first(), "10/12/2026");
    await user.type(last(), "01/12/2026{Tab}");
    await user.click(last());
    await user.keyboard("{Home}{Delete}{Delete}20{End}{Backspace}{Backspace}{Backspace}{Backspace}26{Tab}");
    expect(last()).toHaveValue("20/12/2026");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-10", end: "2026-12-20" }, null);
  });

  it("forgets a first press when the fields are cleared or typed in", async () => {
    const { user, onValueChange } = setup({ clearable: true, defaultValue: { start: "2026-12-01", end: "2026-12-03" } });
    await user.click(button());
    await user.click(day("2026-12-15"));
    await user.click(document.querySelector("[data-psi-date-clear]")!);
    expect(chosen()).toEqual([]);
    await user.click(day("2026-12-20"));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: null, end: null }, null);
    expect(chosen()).toEqual(["20"]);
  });

  it("the open calendar follows the end that is typed", async () => {
    const { user } = setup({ defaultValue: { start: "2026-12-01", end: null } });
    await user.click(button());
    await user.type(last(), "15/03/2027");
    expect(day("2027-03-15")).toHaveAttribute("aria-selected", "true");
    await user.clear(first());
    await user.type(first(), "02/01/2027");
    expect(day("2027-01-02")).toHaveAttribute("aria-selected", "true");
  });
});
