import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { DatePicker } from "./DatePicker.js";
import type { DatePickerProps } from "./DatePicker.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

const TODAY = "2026-12-24";
const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Trade date" });
const time = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Time", hidden: true });
const button = () => screen.getByRole("button", { name: /^Choose date/ });
const done = () => screen.getByRole("button", { name: "Done", hidden: true });
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const isOpen = () => button().getAttribute("aria-expanded") === "true";
const setup = (props: DatePickerProps = {}) => {
  const onValueChange = vi.fn();
  const onProblemChange = vi.fn();
  const all = { "aria-label": "Trade date", locale: "en-GB", today: TODAY, onValueChange: firstArgs(2, onValueChange), onProblemChange: firstArgs(1, onProblemChange), ...props };
  const view = render(<DatePicker {...all} />);
  return { user: userEvent.setup(), onValueChange, onProblemChange, rerender: (more: DatePickerProps) => view.rerender(<DatePicker {...all} {...more} />) };
};

describe("DatePicker time: the field (D210)", () => {
  it("reads and writes a date and a time, with no zone", async () => {
    const { user, onValueChange } = setup({ time: "minute" });
    expect(field()).toHaveAttribute("placeholder", "DD/MM/YYYY HH:MM");
    expect(field()).not.toHaveAttribute("inputmode");
    await user.type(field(), "24/12/2026 9:05");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24T09:05", null);
    await user.tab();
    expect(field()).toHaveValue("24/12/2026 09:05");
  });

  it("without `time` nothing is different", () => {
    setup({ defaultValue: "2026-12-24" });
    expect(field()).toHaveValue("24/12/2026");
    expect(field()).toHaveAttribute("inputmode", "decimal");
    expect(document.querySelector("[data-room]")).toBeNull();
  });

  it("a date alone starts its day once the field is left", async () => {
    const { user, onValueChange, onProblemChange } = setup({ time: "second" });
    await user.type(field(), "24/12/2026");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "unreadable");
    expect(onProblemChange).not.toHaveBeenCalled();
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24T00:00:00", null);
    expect(field()).toHaveValue("24/12/2026 00:00:00");
    expect(onProblemChange).not.toHaveBeenCalled();
  });

  it("takes `fallbackTime`, for a prop too, and holds it inside the limits", async () => {
    const { user, onValueChange } = setup({ time: "minute", fallbackTime: "09:00", defaultValue: "2026-12-24", min: "2026-12-10T10:30" });
    expect(field()).toHaveValue("24/12/2026 09:00");
    await user.clear(field());
    await user.type(field(), "10/12/2026{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-10T10:30", null);
  });

  it("does not move a typed time, and a limit without one is its whole day", async () => {
    const { user, onValueChange } = setup({ time: "minute", min: "2026-12-10T10:30", max: "2026-12-20" });
    await user.type(field(), "10/12/2026 10:29");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-10T10:29", "too-early");
    await user.clear(field());
    await user.type(field(), "20/12/2026 23:59");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-20T23:59", null);
  });

  it("does not guess AM or PM", async () => {
    const { user, onValueChange } = setup({ time: "minute", locale: "en-US" });
    expect(field()).toHaveAttribute("placeholder", "MM/DD/YYYY HH:MM AM");
    await user.type(field(), "12/24/2026 2:03");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "unreadable");
    await user.type(field(), " pm");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24T14:03", null);
    await user.tab();
    expect(field()).toHaveValue("12/24/2026 02:03 PM");
  });

  it("refuses a zone in a prop, with a message", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setup({ time: "minute", value: "2026-12-24T14:03Z" });
    expect(field()).toHaveValue("");
    expect(error).toHaveBeenCalledWith(expect.stringContaining("no zone"));
    error.mockRestore();
  });

  it("asks `isDateUnavailable` with the day", async () => {
    const isDateUnavailable = vi.fn((date: string) => date === "2026-12-25");
    const { user, onValueChange } = setup({ time: "minute", isDateUnavailable });
    await user.type(field(), "25/12/2026 10:00");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-25T10:00", "unavailable");
    expect(isDateUnavailable).toHaveBeenLastCalledWith("2026-12-25", 5);
  });

  it("submits the plain date and time", () => {
    render(<form data-testid="form"><DatePicker name="at" time="second" defaultValue="2026-12-24T14:03" /></form>);
    expect(new FormData(screen.getByTestId<HTMLFormElement>("form")).get("at")).toBe("2026-12-24T14:03:00");
  });
});

describe("DatePicker time: the panel (D210)", () => {
  it("stays open after a day is chosen, keeps the time, and Done closes it", async () => {
    const { user, onValueChange } = setup({ time: "minute", defaultValue: "2026-12-24T14:03" });
    await user.click(button());
    expect(time()).toHaveValue("14:03");
    await user.click(day("2026-12-28"));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-28T14:03", null);
    expect(isOpen()).toBe(true);
    expect(day("2026-12-28")).toHaveFocus();
    await user.click(done());
    expect(isOpen()).toBe(false);
  });

  it("changes the field as soon as the time is whole, and Enter closes", async () => {
    const { user, onValueChange } = setup({ time: "minute", defaultValue: "2026-12-24T14:03" });
    await user.click(button());
    await user.clear(time());
    await user.type(time(), "16:4");
    expect(field()).toHaveValue("24/12/2026 14:03");
    await user.type(time(), "5");
    expect(field()).toHaveValue("24/12/2026 16:45");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24T16:45", null);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await user.keyboard("{Enter}");
    expect(isOpen()).toBe(false);
  });

  it("keeps a time that is set before a day", async () => {
    const { user, onValueChange } = setup({ time: "minute" });
    await user.click(button());
    expect(time()).toHaveValue("00:00");
    await user.clear(time());
    await user.type(time(), "9:30");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(day("2026-12-28"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("2026-12-28T09:30", null);
    expect(time()).toHaveValue("09:30");
  });

  it("Done and Enter go to a time that cannot be read", async () => {
    const { user } = setup({ time: "minute", defaultValue: "2026-12-24T14:03" });
    await user.click(button());
    await user.clear(time());
    await user.type(time(), "25:00{Enter}");
    expect(isOpen()).toBe(true);
    expect(time()).toHaveAttribute("aria-invalid", "true");
    await user.click(done());
    expect(time()).toHaveFocus();
    expect(isOpen()).toBe(true);
    expect(field()).toHaveValue("24/12/2026 14:03");
  });

  it("an emptied time comes back", async () => {
    const { user } = setup({ time: "minute", defaultValue: "2026-12-24T14:03" });
    await user.click(button());
    await user.clear(time());
    await user.tab();
    expect(time()).toHaveValue("14:03");
  });

  it("a day whose limit starts later is no problem", async () => {
    const { user, onValueChange } = setup({ time: "minute", min: "2026-12-10T10:30" });
    await user.click(button());
    await user.click(day("2026-12-10"));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-10T10:30", null);
  });

  it("belongs to no form and to no Field", async () => {
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={submit} data-testid="form">
        <Field label="Trade date" error="Choose one." required>
          <DatePicker time="minute" locale="en-GB" today={TODAY} name="at" />
        </Field>
      </form>,
    );
    const user = userEvent.setup();
    await user.click(button());
    expect(time().form).toBeNull();
    expect(time()).not.toHaveAttribute("aria-invalid");
    expect(time()).not.toBeRequired();
    await user.type(time(), "{Enter}");
    expect(submit).not.toHaveBeenCalled();
  });

  it("takes its words from the provider", async () => {
    render(
      <PsiProvider words={{ DatePicker: { timeLabel: "Uhrzeit", doneLabel: "Fertig" } }}>
        <DatePicker time="minute" today={TODAY} />
      </PsiProvider>,
    );
    await userEvent.click(button());
    expect(screen.getByRole("textbox", { name: "Uhrzeit", hidden: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fertig", hidden: true })).toBeInTheDocument();
  });
});

describe("DatePicker presets (D210)", () => {
  const presets: DatePickerProps["presets"] = [
    { label: "Today", value: (today) => today },
    { label: "Now", value: (_, now) => now },
    { label: "Year end", value: "2026-12-31" },
  ];
  const choice = (name: string) => screen.getByRole("button", { name });
  const status = () => document.querySelector("[data-psi-date-status]")!;

  it("fills the field, solves a problem, keeps the focus and says it once", async () => {
    const { user, onValueChange, onProblemChange } = setup({ presets });
    await user.type(field(), "24/13/2026");
    await user.tab();
    expect(onProblemChange).toHaveBeenLastCalledWith("unreadable");
    onValueChange.mockClear();
    await user.click(choice("Today"));
    expect(field()).toHaveValue("24/12/2026");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("2026-12-24", null);
    expect(onProblemChange).toHaveBeenLastCalledWith(null);
    expect(choice("Today")).toHaveFocus();
    expect(status()).toHaveTextContent("Today: 24 Dec 2026");
    // The next press, after other work, is said again.
    await user.click(field());
    expect(status()).toBeEmptyDOMElement();
  });

  it("gives the clock of the provider's time zone at the press", async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 20, 30, 15), toFake: ["Date"] });
    try {
      const onValueChange = vi.fn();
      render(
        <PsiProvider formats={{ locale: "en-GB", timeZone: "Asia/Tokyo" }}>
          <DatePicker aria-label="Trade date" time="second" presets={presets} onValueChange={firstArgs(2, onValueChange)} />
        </PsiProvider>,
      );
      fireEvent.click(choice("Now"));
      expect(onValueChange).toHaveBeenLastCalledWith("2026-12-25T05:30:15", null);
      fireEvent.click(choice("Today"));
      expect(onValueChange).toHaveBeenLastCalledWith("2026-12-25T00:00:00", null);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports one that is outside the limits", async () => {
    const { user, onValueChange } = setup({ presets, max: "2026-12-30" });
    await user.click(choice("Year end"));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-31", "too-late");
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("are a group with the field's name, off with the field", () => {
    const { rerender } = setup({ presets });
    expect(within(screen.getByRole("group", { name: "Trade date" })).getAllByRole("button")).toHaveLength(3);
    rerender({ presets, readOnly: true });
    expect(choice("Today")).toBeDisabled();
  });

  it("className and style go to the element around both", () => {
    setup({ presets, className: "mine" });
    expect(document.querySelector("[data-psi-date-presets]")).toHaveClass("mine");
    expect(document.querySelector("[data-psi-date-picker]")).not.toHaveClass("mine");
  });

  it("speaks through the provider when there is one", async () => {
    const onAnnounce = vi.fn();
    render(
      <PsiProvider onAnnounce={onAnnounce}>
        <DatePicker locale="en-GB" today={TODAY} presets={presets} />
      </PsiProvider>,
    );
    await userEvent.click(choice("Today"));
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith("Today: 24 Dec 2026", expect.anything());
    expect(status()).toBeNull();
  });
});

describe("DatePicker: emptied from outside (D210)", () => {
  function App({ onStore }: { onStore?: (value: string | null) => void }) {
    const [value, setValue] = useState<string | null>(null);
    return (
      <>
        <DatePicker
          aria-label="Trade date"
          locale="en-GB"
          today={TODAY}
          value={value}
          onValueChange={(next) => {
            onStore?.(next);
            setValue(next);
          }}
        />
        <button onClick={() => setValue("")}>Empty</button>
        <button onClick={() => setValue(null)}>Null</button>
      </>
    );
  }

  it('null is no change, "" empties the field, and so does the way back', async () => {
    const onStore = vi.fn();
    render(<App onStore={onStore} />);
    const user = userEvent.setup();
    await user.type(field(), "24/13/2026");
    await user.tab();
    await user.click(screen.getByText("Null"));
    expect(field()).toHaveValue("24/13/2026");
    await user.click(screen.getByText("Empty"));
    expect(field()).toHaveValue("");
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(field()).toBeValid();
    await user.type(field(), "hello");
    await user.tab();
    expect(field()).toHaveValue("hello");
    await user.click(screen.getByText("Empty"));
    expect(field()).toHaveValue("");
  });

  it("the answer to its own report takes nothing away", async () => {
    // The app writes every null as "".
    function Mapped() {
      const [value, setValue] = useState<string | null>("2026-12-24");
      return <DatePicker aria-label="Trade date" locale="en-GB" value={value} onValueChange={(next) => setValue(next ?? "")} />;
    }
    render(<Mapped />);
    const user = userEvent.setup();
    await user.clear(field());
    await user.type(field(), "2x");
    expect(field()).toHaveValue("2x");
    await user.tab();
    expect(field()).toHaveValue("2x");
  });

  it("text that can be read is not replaced by the other empty value", async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.click(screen.getByText("Empty"));
    await user.type(field(), "24/12/2026");
    expect(field()).toHaveValue("24/12/2026");
  });
});

describe("DatePicker: an input method (D210)", () => {
  it("leaves Enter with key code 229 alone", async () => {
    const { user, onProblemChange } = setup();
    await user.type(field(), "2x");
    act(() => void fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 }));
    expect(onProblemChange).not.toHaveBeenCalled();
    act(() => void fireEvent.keyDown(field(), { key: "Enter", keyCode: 13 }));
    expect(onProblemChange).toHaveBeenLastCalledWith("unreadable");
  });

  it("and in the time field", async () => {
    const { user } = setup({ time: "minute", defaultValue: "2026-12-24T14:03" });
    await user.click(button());
    const event = createEvent.keyDown(time(), { key: "Enter", keyCode: 229 });
    fireEvent(time(), event);
    expect(isOpen()).toBe(true);
    expect(event.defaultPrevented).toBe(false);
  });

  it("reads full-width digits", async () => {
    const { user, onValueChange } = setup({ time: "minute" });
    await user.type(field(), "２４／１２／２０２６　１４：０３");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-24T14:03", null);
  });
});
