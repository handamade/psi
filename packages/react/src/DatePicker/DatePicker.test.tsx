import { createRef, StrictMode, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { DatePicker } from "./DatePicker.js";
import type { DatePickerProps } from "./DatePicker.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

const TODAY = "2026-12-24";
const field = () => screen.getByRole<HTMLInputElement>("textbox");
const button = () => screen.getByRole("button", { name: /^Choose date/ });
const panel = () => document.querySelector<HTMLElement>("[data-psi-popover]")!;
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const task = () => act(() => new Promise<void>((done) => setTimeout(done, 5)));
const setup = (props: DatePickerProps = {}) => {
  const onValueChange = vi.fn();
  const onProblemChange = vi.fn();
  const all = { "aria-label": "Trade date", locale: "en-GB", today: TODAY, onValueChange: firstArgs(2, onValueChange), onProblemChange: firstArgs(1, onProblemChange), ...props };
  const view = render(<DatePicker {...all} />);
  return { user: userEvent.setup(), onValueChange, onProblemChange, rerender: (more: DatePickerProps) => view.rerender(<DatePicker {...all} {...more} />) };
};
const weekends: DatePickerProps["isDateUnavailable"] = (_, weekday) => weekday === 0 || weekday === 6;

describe("DatePicker: typing (D203)", () => {
  it("reads the locale's order and reports a plain date", async () => {
    const { user, onValueChange } = setup();
    expect(field()).toHaveAccessibleName("Trade date");
    expect(field()).toHaveAttribute("placeholder", "DD/MM/YYYY");
    await user.type(field(), "3/4/2026");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-04-03", null);
    // The text stays as typed until the field is left.
    expect(field()).toHaveValue("3/4/2026");
    await user.tab();
    expect(field()).toHaveValue("03/04/2026");
  });

  it("the same text is another day in American English", async () => {
    const { user, onValueChange } = setup({ locale: "en-US" });
    await user.type(field(), "3/4/2026");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-03-04", null);
  });

  it("takes the format and the locale from the provider, and a prop over it", () => {
    render(
      <PsiProvider formats={{ locale: "de", dates: { format: "yyyy-MM-dd" } }}>
        <DatePicker aria-label="A" defaultValue="2026-12-24" />
        <DatePicker aria-label="B" defaultValue="2026-12-24" format="d.M.yyyy" />
      </PsiProvider>,
    );
    expect(screen.getByRole("textbox", { name: "A" })).toHaveValue("2026-12-24");
    expect(screen.getByRole("textbox", { name: "A" })).toHaveAttribute("placeholder", "JJJJ-MM-TT");
    expect(screen.getByRole("textbox", { name: "B" })).toHaveValue("24.12.2026");
  });

  it("counts a two-digit year when the field is left or Enter is pressed", async () => {
    const { user, onValueChange } = setup();
    await user.type(field(), "24/12/26");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "unreadable");
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24", null);
    expect(field()).toHaveValue("24/12/2026");
  });

  it("keeps text it cannot read, and shows the problem once the field is left", async () => {
    const { user, onValueChange, onProblemChange } = setup();
    await user.type(field(), "31/02/2026");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "unreadable");
    expect(onProblemChange).not.toHaveBeenCalled();
    expect(field()).not.toHaveAttribute("aria-invalid");
    await user.tab();
    expect(field()).toHaveValue("31/02/2026");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(onProblemChange).toHaveBeenCalledExactlyOnceWith("unreadable");
    // On show until it is solved.
    await user.clear(field());
    expect(onProblemChange).toHaveBeenLastCalledWith(null);
    expect(field()).not.toHaveAttribute("aria-invalid");
  });

  it("reports a date outside the limits or switched off, and does not move it", async () => {
    const { user, onValueChange } = setup({ min: "2026-12-10", max: "2026-12-31", isDateUnavailable: weekends });
    for (const [text, date, problem] of [
      ["09/12/2026", "2026-12-09", "too-early"],
      ["01/01/2027", "2027-01-01", "too-late"],
      ["26/12/2026", "2026-12-26", "unavailable"],
      ["28/12/2026", "2026-12-28", null],
    ] as const) {
      await user.clear(field());
      await user.type(field(), text);
      expect(onValueChange).toHaveBeenLastCalledWith(date, problem);
      expect(field().validationMessage === "").toBe(problem === null);
    }
  });

  it("waits for the form with showProblem={false}", async () => {
    const { user, onProblemChange, rerender } = setup({ showProblem: false });
    await user.type(field(), "x");
    await user.tab();
    expect(onProblemChange).toHaveBeenLastCalledWith("unreadable");
    expect(field()).not.toHaveAttribute("aria-invalid");
    rerender({ showProblem: true });
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("controlled: shows `value`, and a refused change goes back", async () => {
    const { user, onValueChange, rerender } = setup({ value: "2026-12-24" });
    await user.type(field(), "{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "unreadable");
    expect(field()).toHaveValue("24/12/2026");
    rerender({ value: "2027-01-05" });
    expect(field()).toHaveValue("05/01/2027");
    rerender({ value: null });
    expect(field()).toHaveValue("");
  });

  it("controlled by an app that stores all it hears, typing works", async () => {
    const App = () => {
      const [value, setValue] = useState<string | null>(null);
      return (<><DatePicker aria-label="Trade date" locale="en-GB" today={TODAY} value={value} onValueChange={setValue} /><output>{value}</output></>);
    };
    const user = userEvent.setup();
    render(<StrictMode><App /></StrictMode>);
    await user.type(field(), "24.12.2026");
    expect(screen.getByRole("status")).toHaveTextContent("2026-12-24");
    expect(field()).toHaveValue("24.12.2026");
  });

  it("clears, and gives the field the focus", async () => {
    const { user, onValueChange } = setup({ clearable: true, defaultValue: TODAY });
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, null);
    expect(field()).toHaveValue("");
    expect(field()).toHaveFocus();
  });

  it("clears text that is no date", async () => {
    const { user, onValueChange } = setup({ clearable: true });
    await user.type(field(), "x");
    await user.click(document.querySelector<HTMLElement>("[data-psi-date-clear]")!);
    expect(onValueChange).toHaveBeenLastCalledWith(null, null);
    expect(field()).toHaveValue("");
  });
});

describe("DatePicker: the calendar (D203)", () => {
  it("opens at the value, with the focus on it, and is named after the field", async () => {
    const { user } = setup({ defaultValue: "2027-03-15" });
    expect(button()).toHaveAccessibleName("Choose date Trade date");
    expect(button()).toHaveAccessibleDescription(/15 March 2027/);
    expect(button()).toHaveAttribute("aria-expanded", "false");
    expect(day("2027-03-15")).toBeNull();
    await user.click(button());
    expect(button()).toHaveAttribute("aria-expanded", "true");
    expect(panel()).toHaveAttribute("role", "dialog");
    expect(panel()).toHaveAccessibleName("Choose date Trade date");
    expect(button()).toHaveAttribute("aria-controls", panel().id);
    expect(day("2027-03-15")).toHaveFocus();
  });

  it("opens at today without a value", async () => {
    const { user } = setup();
    await user.click(button());
    expect(day(TODAY)).toHaveFocus();
    expect(button()).not.toHaveAccessibleDescription();
  });

  it("choosing a day sets it, closes, and gives the button the focus", async () => {
    const { user, onValueChange } = setup();
    await user.click(button());
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("2026-12-25", null);
    expect(field()).toHaveValue("25/12/2026");
    expect(button()).toHaveAttribute("aria-expanded", "false");
    expect(button()).toHaveFocus();
  });

  it("Escape closes it and changes nothing, and it opens at the value again", async () => {
    const { user, onValueChange } = setup({ defaultValue: TODAY });
    await user.click(button());
    await user.keyboard("{PageDown}{Escape}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(button()).toHaveFocus();
    await user.click(button());
    expect(day(TODAY)).toHaveFocus();
  });

  it("Alt and Down opens it from the field, at what was typed", async () => {
    const { user } = setup();
    await user.type(field(), "5/1/27");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(day("2027-01-05")).toHaveFocus();
    expect(field()).toHaveValue("05/01/2027");
  });

  it("follows what is typed while it is open", async () => {
    const { user } = setup();
    await user.click(button());
    await user.click(field());
    expect(button()).toHaveAttribute("aria-expanded", "true");
    await user.type(field(), "14/02/2027");
    expect(day("2027-02-14")).toHaveAttribute("aria-selected", "true");
  });

  it("a second press on the button closes it", async () => {
    const { user } = setup();
    await user.click(button());
    await user.click(button());
    expect(button()).toHaveAttribute("aria-expanded", "false");
  });

  it("does not choose a switched-off day, and shows a mark", async () => {
    const { user, onValueChange } = setup({ isDateUnavailable: weekends, marks: [{ date: "2026-12-29", label: "Settlement date" }] });
    await user.click(button());
    await user.click(day("2026-12-26"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(button()).toHaveAttribute("aria-expanded", "true");
    expect(panel()).toHaveTextContent("Settlement date: 29 Dec 2026");
  });

  it.each(["disabled", "readOnly"] as const)("%s turns the button off, and closes an open one", async (prop) => {
    const { user, rerender } = setup({ clearable: true, defaultValue: TODAY });
    await user.click(button());
    rerender({ [prop]: true });
    expect(button()).toBeDisabled();
    expect(button()).toHaveAttribute("aria-expanded", "false");
    fireEvent.keyDown(field(), { key: "ArrowDown", altKey: true });
    expect(button()).toHaveAttribute("aria-expanded", "false");
    rerender({ [prop]: false });
    expect(button()).toHaveAttribute("aria-expanded", "false");
  });

  it("takes its words from the provider", () => {
    render(
      <PsiProvider words={{ DatePicker: { openLabel: "Datum wählen", clearLabel: "Leeren" } }}>
        <DatePicker aria-label="Handelstag" locale="de" clearable defaultValue={TODAY} />
      </PsiProvider>,
    );
    expect(screen.getByRole("button", { name: "Datum wählen Handelstag" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leeren" })).toBeInTheDocument();
  });
});

describe("DatePicker: in a form (D203)", () => {
  it("is wired by a Field", () => {
    render(
      <Field label="Trade date" error="Enter a date" required>
        <DatePicker locale="en-GB" today={TODAY} />
      </Field>,
    );
    expect(field()).toHaveAccessibleName(/^Trade date/);
    expect(field()).toHaveAccessibleDescription("Enter a date");
    expect(field()).toBeRequired();
    expect(field()).toBeInvalid();
    expect(button()).toHaveAccessibleName(/^Choose date Trade date/);
  });

  it("submits the plain date, resets, and focuses by its name", async () => {
    const { container } = render(
      <form>
        <DatePicker aria-label="Trade date" locale="en-GB" today={TODAY} name="trade" defaultValue="2026-12-01" />
      </form>,
    );
    const form = container.querySelector("form")!;
    const user = userEvent.setup();
    expect(new FormData(form).get("trade")).toBe("2026-12-01");
    await user.clear(field());
    await user.type(field(), "x");
    expect(new FormData(form).get("trade")).toBe("");
    expect(form.checkValidity()).toBe(false);
    act(() => form.reset());
    await task();
    expect(field()).toHaveValue("01/12/2026");
    expect(form.checkValidity()).toBe(true);
    act(() => button().focus());
    act(() => (form.elements.namedItem("trade") as HTMLInputElement).focus());
    expect(field()).toHaveFocus();
  });

  it("Enter submits the date with a two-digit year", async () => {
    const submitted = vi.fn();
    render(
      <form onSubmit={(event) => { event.preventDefault(); submitted(new FormData(event.currentTarget).get("trade")); }}>
        <DatePicker aria-label="Trade date" locale="en-GB" today={TODAY} name="trade" />
        <button>Save</button>
      </form>,
    );
    await userEvent.type(field(), "24/12/26{Enter}");
    expect(submitted).toHaveBeenCalledExactlyOnceWith("2026-12-24");
  });

  it("forwards ref and native attributes to the input, className and style to the box", () => {
    const ref = createRef<HTMLInputElement>();
    render(<DatePicker ref={ref} id="d" data-x="1" className="mine" style={{ color: "red" }} aria-label="D" />);
    expect(ref.current).toBe(field());
    expect(field()).toHaveAttribute("id", "d");
    expect(field()).toHaveAttribute("data-x", "1");
    expect(document.querySelector("[data-psi-date-picker]")).toHaveClass("mine");
  });

  it("reads what was typed before the page was live", async () => {
    const onValueChange = vi.fn();
    const app = <DatePicker aria-label="Trade date" locale="en-GB" today={TODAY} onValueChange={firstArgs(2, onValueChange)} />;
    const host = document.createElement("div");
    document.body.append(host);
    host.innerHTML = renderToString(app);
    host.querySelector("input")!.value = "24/12/2026";
    const root = await act(async () => hydrateRoot(host, app));
    expect(onValueChange).toHaveBeenCalledWith("2026-12-24", null);
    act(() => root.unmount());
    host.remove();
  });

  it("says in development that a value is no date", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<DatePicker aria-label="D" value="12/25/2026" />);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('DatePicker: "12/25/2026" is not a date'));
    expect(field()).toHaveValue("");
    error.mockRestore();
  });
});

describe("DatePicker: after a review (D203)", () => {
  it.each(["{Tab}", "{Enter}"])("a problem on show is solved by a two-digit year and %s", async (key) => {
    const { user, onValueChange, onProblemChange } = setup();
    await user.type(field(), "31/02/26{Tab}");
    expect(onProblemChange).toHaveBeenLastCalledWith("unreadable");
    await user.clear(field());
    await user.type(field(), "31/02/26{Tab}");
    await user.click(field());
    await user.keyboard("{Home}{Delete}{Delete}28" + key);
    expect(field()).toHaveValue("28/02/2026");
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-02-28", null);
    expect(onProblemChange).toHaveBeenLastCalledWith(null);
  });

  it("writes a corrected date in full again, also while it is still wrong", async () => {
    const { user } = setup({ min: "2026-12-20", defaultValue: "2026-12-09" });
    await user.click(field());
    await user.clear(field());
    await user.type(field(), "09/12/2026{Tab}");
    await user.click(field());
    await user.keyboard("{Home}{Delete}{Delete}8{Tab}");
    expect(field()).toHaveValue("08/12/2026");
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("opens with its limits the wrong way round", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { user } = setup({ min: "2027-02-10", max: "2026-10-01" });
    await user.click(button());
    expect(day("2027-02-10")).toHaveAttribute("aria-disabled", "true");
    error.mockRestore();
  });

  it("Alt and Down go to the calendar that is open already", async () => {
    const { user } = setup({ defaultValue: "2026-12-22" });
    await user.click(button());
    await task();
    await user.click(field());
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await task();
    expect(day("2026-12-22")).toHaveFocus();
  });

  it("a press on the box beside the text goes to the field, one on a button does not", () => {
    setup();
    const box = document.querySelector("[data-psi-date-picker]")!;
    act(() => void fireEvent.mouseDown(button()));
    expect(field()).not.toHaveFocus();
    act(() => void fireEvent.mouseDown(box));
    expect(field()).toHaveFocus();
  });

  it("the focus goes to the field when the app makes it read only on a choice", async () => {
    function Saving() {
      const [date, setDate] = useState<string | null>(null);
      return <DatePicker aria-label="Trade date" locale="en-GB" today={TODAY} value={date} onValueChange={setDate} readOnly={date !== null} />;
    }
    render(<Saving />);
    const user = userEvent.setup();
    await user.click(button());
    await task();
    await user.click(day("2026-12-23"));
    await task();
    expect(field()).toHaveFocus();
  });
});
