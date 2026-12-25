import { createRef, StrictMode, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { NumberInput } from "./NumberInput.js";
import type { NumberInputProblem, NumberInputProps } from "./NumberInput.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

const field = () => screen.getByLabelText<HTMLInputElement>("Amount");
const task = () => act(() => new Promise<void>((done) => setTimeout(done, 5)));
const setup = (props: NumberInputProps = {}) => {
  const onValueChange = vi.fn();
  const onProblemChange = vi.fn();
  render(<NumberInput aria-label="Amount" locale="en" onValueChange={firstArgs(2, onValueChange)} onProblemChange={firstArgs(1, onProblemChange)} {...props} />);
  return { user: userEvent.setup(), onValueChange, onProblemChange };
};

describe("NumberInput: the value (D178)", () => {
  it("is a plain text box that reports a decimal string", async () => {
    const { user, onValueChange } = setup();
    expect(field()).toHaveAttribute("type", "text");
    expect(field()).toBe(screen.getByRole("textbox", { name: "Amount" }));
    await user.type(field(), "1234.50");
    expect(onValueChange).toHaveBeenLastCalledWith("1234.50", null);
    await user.clear(field());
    expect(onValueChange).toHaveBeenLastCalledWith(null, null);
  });

  it("groups on leaving and ungroups on entering", async () => {
    const { user } = setup({ defaultValue: "1234567.5", fractionDigits: 2 });
    expect(field()).toHaveValue("1,234,567.50");
    await user.tab();
    expect(field()).toHaveValue("1234567.50");
    await user.tab();
    expect(field()).toHaveValue("1,234,567.50");
  });

  it.each([
    ["de", "1234567,5", "1.234.567,50"],
    ["fr", "1234567,5", "1\u202f234\u202f567,50"],
    ["ar-EG", "1234567٫5", "١٬٢٣٤٬٥٦٧٫٥٠"],
  ])("in %s", async (locale, typed, shown) => {
    const { user, onValueChange } = setup({ locale, fractionDigits: 2 });
    await user.type(field(), typed);
    expect(onValueChange).toHaveBeenLastCalledWith("1234567.50", null);
    await user.tab();
    expect(field()).toHaveValue(shown);
  });

  it("reports the decimal places it has while typing, so leaving the field reports nothing new", async () => {
    const { user, onValueChange } = setup({ fractionDigits: 2 });
    await user.type(field(), "12");
    expect(onValueChange.mock.calls).toEqual([["1.00", null], ["12.00", null]]);
    await user.tab();
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(field()).toHaveValue("12.00");
  });

  it("code that focuses and then selects gets the whole number", () => {
    setup({ defaultValue: "1234567" });
    act(() => {
      field().focus();
      field().select();
    });
    expect(field()).toHaveValue("1234567");
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 7]);
  });

  it("keeps every digit of a long value", async () => {
    const { user, onValueChange } = setup();
    await user.click(field());
    await user.paste("9007199254740993.123456789012345678");
    expect(onValueChange).toHaveBeenLastCalledWith("9007199254740993.123456789012345678", null);
    await user.tab();
    expect(field()).toHaveValue("9,007,199,254,740,993.123456789012345678");
  });

  it("controlled: shows `value`, and a refused change goes back", async () => {
    const { user } = setup({ value: "4" });
    await user.type(field(), "2");
    expect(field()).toHaveValue("4");
  });

  it("controlled: an app that stores a number's shorter form does not disturb the typing", async () => {
    function App() {
      const [value, setValue] = useState<string | null>(null);
      return <NumberInput aria-label="Amount" locale="en" value={value} onValueChange={(v) => setValue(v === null ? null : String(Number(v)))} />;
    }
    render(<App />);
    const user = userEvent.setup();
    await user.type(field(), "12.50");
    expect(field()).toHaveValue("12.50");
    await user.tab();
    expect(field()).toHaveValue("12.5");
  });

  it("controlled: follows `value`, `locale` and `fractionDigits`", () => {
    const { rerender } = render(<NumberInput aria-label="Amount" locale="en" value="1234.5" />);
    rerender(<NumberInput aria-label="Amount" locale="en" value="2345.5" />);
    expect(field()).toHaveValue("2,345.5");
    rerender(<NumberInput aria-label="Amount" locale="de" value="2345.5" fractionDigits={2} />);
    expect(field()).toHaveValue("2.345,50");
    rerender(<NumberInput aria-label="Amount" locale="de" value={null} fractionDigits={2} />);
    expect(field()).toHaveValue("");
  });

  it("a value that is not a decimal is an error in development and shows as empty", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setup({ value: "1,5" });
    expect(field()).toHaveValue("");
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"1,5"'));
    error.mockRestore();
  });

  it("never lets a blank start: spaces alone are an empty field", async () => {
    const { user, onValueChange } = setup();
    await user.type(field(), "  ");
    expect(field()).toHaveValue("");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("renders on a server", () => {
    expect(renderToString(<NumberInput locale="de" defaultValue="1234.5" unit="%" />)).toContain('value="1.234,5"');
  });

  it("a read-only field keeps its grouping on focus", async () => {
    const { user } = setup({ defaultValue: "1234", readOnly: true, step: 1 });
    await user.tab();
    await user.keyboard("{ArrowUp}");
    expect(field()).toHaveValue("1,234");
  });
});

describe("NumberInput: problems (D178)", () => {
  const cases: [string, NumberInputProps, string | null, NumberInputProblem, string][] = [
    ["1,5", {}, null, "unreadable", "1,5"],
    ["1m", {}, null, "unreadable", "1m"],
    ["1.5", { locale: "de" }, null, "unreadable", "1.5"],
    ["12.345", { fractionDigits: 2 }, "12.345", "too-precise", "12.345"],
    ["-1", { min: 0 }, "-1", "too-low", "-1"],
    ["1500", { max: 100 }, "1500", "too-high", "1,500"],
  ];
  it.each(cases)("%s with %o", async (typed, props, value, problem, left) => {
    const { user, onValueChange, onProblemChange } = setup(props);
    await user.type(field(), typed);
    expect(onValueChange).toHaveBeenLastCalledWith(value, problem);
    expect(onProblemChange).not.toHaveBeenCalled();
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(field().validity.customError).toBe(true);
    await user.tab();
    expect(field()).toHaveValue(left);
    expect(onProblemChange).toHaveBeenCalledExactlyOnceWith(problem);
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(field().parentElement!.className).toContain("error");
  });

  it("a shown problem stays until it is solved, and the next one waits for leaving", async () => {
    const { user, onProblemChange } = setup({ max: 100 });
    await user.type(field(), "1500");
    await user.tab();
    await user.click(field());
    await user.type(field(), "{Backspace}");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    await user.type(field(), "{Backspace}");
    expect(field()).not.toHaveAttribute("aria-invalid");
    await user.type(field(), "00");
    expect(field()).not.toHaveAttribute("aria-invalid");
    await user.keyboard("{Enter}");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(onProblemChange.mock.calls).toEqual([["too-high"], [null], ["too-high"]]);
  });

  it("trailing zeros past fractionDigits are padding, not precision", async () => {
    const { user, onValueChange } = setup({ fractionDigits: 2 });
    await user.type(field(), "12.500");
    expect(onValueChange).toHaveBeenLastCalledWith("12.50", null);
  });

  it("a value passed in outside the range is reported once, StrictMode included", () => {
    const onProblemChange = vi.fn();
    render(<StrictMode><NumberInput aria-label="Amount" locale="en" value="150" max="100" onProblemChange={firstArgs(1, onProblemChange)} /></StrictMode>);
    expect(onProblemChange).toHaveBeenCalledExactlyOnceWith("too-high");
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("words the browser's message", async () => {
    const { user } = setup({ problemMessage: (problem) => `Fehler: ${problem}` });
    await user.type(field(), "x");
    expect(field().validationMessage).toBe("Fehler: unreadable");
    await user.clear(field());
    expect(field().validationMessage).toBe("");
  });

  it("a Field shows the app's words for it", async () => {
    function App() {
      const [problem, setProblem] = useState<NumberInputProblem | null>(null);
      return (
        <Field label="Amount" error={problem && "At most 100."}>
          <NumberInput locale="en" max={100} unit="%" onProblemChange={setProblem} />
        </Field>
      );
    }
    render(<App />);
    const user = userEvent.setup();
    await user.type(field(), "101");
    await user.tab();
    expect(field()).toHaveAccessibleDescription("% At most 100.");
  });
});

describe("NumberInput: stepping (D178)", () => {
  it("without a step it is not a spinbutton, and arrows are the browser's", () => {
    setup({ defaultValue: "5", min: 0, max: 10 });
    expect(screen.queryByRole("spinbutton")).toBeNull();
    expect(field()).not.toHaveAttribute("aria-valuemin");
    expect(fireEvent.keyDown(field(), { key: "ArrowUp" })).toBe(true);
    expect(field()).toHaveValue("5");
  });

  it("keeps the decimals: 1.08500 and 0.0001", async () => {
    const { user, onValueChange } = setup({ defaultValue: "1.08500", step: 0.0001 });
    await user.tab();
    await user.keyboard("{ArrowUp}");
    expect(field()).toHaveValue("1.08510");
    expect(onValueChange).toHaveBeenLastCalledWith("1.08510", null);
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(field()).toHaveValue("1.08490");
    await user.keyboard("{PageUp}");
    expect(field()).toHaveValue("1.08590");
    await user.keyboard("{PageDown}");
    expect(field()).toHaveValue("1.08490");
  });

  it("stops at the limits, and never steps the wrong way", async () => {
    const { user, onValueChange } = setup({ defaultValue: "99.5", step: 1, min: 0, max: 100 });
    await user.tab();
    await user.keyboard("{ArrowUp}");
    expect(field()).toHaveValue("100.0");
    onValueChange.mockClear();
    await user.keyboard("{ArrowUp}{PageUp}");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.clear(field());
    await user.keyboard("150{ArrowUp}");
    expect(field()).toHaveValue("150");
    await user.keyboard("{ArrowDown}");
    expect(field()).toHaveValue("100");
  });

  it("an empty field steps from 0, inside the limits", async () => {
    const { user } = setup({ step: 5, min: 20 });
    await user.tab();
    await user.keyboard("{ArrowUp}");
    expect(field()).toHaveValue("20");
  });

  it("does not replace text it cannot read", async () => {
    const { user } = setup({ step: 1 });
    await user.type(field(), "1m{ArrowUp}");
    expect(field()).toHaveValue("1m");
  });

  it("leaves Home, End, modified arrows and a caller's own handling alone", () => {
    setup({ defaultValue: "5", step: 1, min: 0, max: 10, onKeyDown: (e) => e.key === "PageUp" && e.preventDefault() });
    for (const init of [{ key: "Home" }, { key: "End" }, { key: "ArrowUp", shiftKey: true }, { key: "ArrowUp", metaKey: true }, { key: "ArrowUp", altKey: true }, { key: "ArrowUp", ctrlKey: true }]) {
      expect(fireEvent.keyDown(field(), init)).toBe(true);
    }
    fireEvent.keyDown(field(), { key: "PageUp" });
    expect(field()).toHaveValue("5");
  });

  it("fires the native input event, so onChange and a form's own listener hear a step", async () => {
    const onChange = vi.fn();
    const onInput = vi.fn();
    render(<form onInput={onInput}><NumberInput aria-label="Amount" locale="en" defaultValue="1" step={1} onChange={onChange} /></form>);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onInput).toHaveBeenCalledTimes(1);
  });

  it("exposes the value and the limits as plain decimals", async () => {
    const { user } = setup({ defaultValue: "1234.5", step: "0.5", min: 0, max: "5000", locale: "de" });
    const spin = screen.getByRole("spinbutton", { name: "Amount" });
    expect(spin).toHaveAttribute("aria-valuenow", "1234.5");
    expect(spin).toHaveAttribute("aria-valuetext", "1.234,5");
    expect(spin).toHaveAttribute("aria-valuemin", "0");
    expect(spin).toHaveAttribute("aria-valuemax", "5000");
    await user.clear(spin);
    expect(spin).not.toHaveAttribute("aria-valuenow");
    expect(spin).not.toHaveAttribute("aria-valuetext");
    await user.type(spin, "12");
    expect(spin).toHaveAttribute("aria-valuenow", "12");
    expect(spin).toHaveAttribute("aria-valuetext", "12");
  });
});

describe("NumberInput: the unit (D178)", () => {
  it("is described once and is not in the name, in a hand-written label too", () => {
    render(<label>Amount <NumberInput locale="en" unit="%" aria-describedby="more" /><span id="more">Whole site</span></label>);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAccessibleName(expect.not.stringContaining("%"));
    expect(input).toHaveAccessibleDescription("% Whole site");
  });

  it("unitLabel is read in its place", () => {
    setup({ unit: "kg", unitLabel: "kilograms" });
    expect(field()).toHaveAccessibleDescription("kilograms");
    expect(screen.getByText("kg")).toHaveAttribute("aria-hidden", "true");
  });

  it("clicking it focuses the field", () => {
    setup({ unit: "%", defaultValue: "80" });
    fireEvent.mouseDown(screen.getByText("%"));
    expect(field()).toHaveFocus();
    expect(field().selectionStart).toBe(2);
  });

  it("a pasted value may carry it", async () => {
    const { user, onValueChange } = setup({ unit: "%" });
    await user.click(field());
    await user.paste("12.5 %");
    expect(onValueChange).toHaveBeenLastCalledWith("12.5", null);
    await user.tab();
    expect(field()).toHaveValue("12.5");
  });
});

describe("NumberInput: the rest is Input (D178)", () => {
  it("submits the plain decimal, and nothing under the visible text", async () => {
    const { container } = render(<form><NumberInput aria-label="Amount" locale="de" name="amount" defaultValue="1234.5" fractionDigits={2} /></form>);
    const data = () => [...new FormData(container.querySelector("form")!).entries()];
    expect(data()).toEqual([["amount", "1234.50"]]);
    const user = userEvent.setup();
    await user.clear(field());
    expect(data()).toEqual([["amount", ""]]);
    await user.type(field(), "1.5");
    expect(data()).toEqual([["amount", ""]]);
  });

  it("a disabled field submits nothing", () => {
    const { container } = render(<form><NumberInput aria-label="Amount" name="amount" defaultValue="5" disabled /></form>);
    expect([...new FormData(container.querySelector("form")!).entries()]).toEqual([]);
  });

  it("a form reset returns an uncontrolled field to its default and reports it", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<form><NumberInput aria-label="Amount" locale="en" defaultValue="1234" onValueChange={firstArgs(2, onValueChange)} /></form>);
    const user = userEvent.setup();
    await user.clear(field());
    await user.type(field(), "x");
    await user.tab();
    act(() => container.querySelector("form")!.reset());
    await task();
    expect(field()).toHaveValue("1,234");
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(onValueChange).toHaveBeenLastCalledWith("1234", null);
  });

  it("a form reset shows a controlled field's value again and reports nothing", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<form><NumberInput aria-label="Amount" locale="en" value={null} onValueChange={firstArgs(2, onValueChange)} /></form>);
    const user = userEvent.setup();
    await user.type(field(), "x");
    onValueChange.mockClear();
    act(() => container.querySelector("form")!.reset());
    await task();
    expect(field()).toHaveValue("");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("takes the Field's wiring, with the unit first in the description", () => {
    render(<Field label="Amount" required error="Enter an amount."><NumberInput unit="%" /></Field>);
    const input = screen.getByRole("textbox");
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("% Enter an amount.");
    expect(input.parentElement!.className).toContain("error");
  });

  it("sizes, class, style, ref and native attributes", () => {
    const ref = createRef<HTMLInputElement>();
    setup({ size: 24, className: "mine", style: { maxWidth: 90 }, ref, placeholder: "0", autoComplete: "off" });
    const box = field().parentElement!;
    expect(box.className).toContain("size24");
    expect(box).toHaveClass("mine");
    expect(box).toHaveStyle({ maxWidth: "90px" });
    expect(ref.current).toBe(field());
    expect(field()).toHaveAttribute("placeholder", "0");
    expect(field()).toHaveAttribute("autocomplete", "off");
  });

  it("without a size takes the density's default (D174)", () => {
    setup();
    expect(field().parentElement!.className).toContain("sizeDefault");
  });

  it("asks for a numeric pad only when the pad can type every value", () => {
    const mode = (props: NumberInputProps) => {
      const { unmount } = render(<NumberInput aria-label="Amount" locale="en" {...props} />);
      const value = field().getAttribute("inputmode");
      unmount();
      return value;
    };
    expect(mode({ min: 0 })).toBe("decimal");
    expect(mode({ min: 0, fractionDigits: 0 })).toBe("numeric");
    expect(mode({})).toBeNull();
    expect(mode({ min: -5 })).toBeNull();
    expect(mode({ min: 0, locale: "de" })).toBeNull();
    expect(mode({ min: 0, locale: "de", fractionDigits: 0 })).toBe("numeric");
    expect(mode({ inputMode: "text", min: 0 })).toBe("text");
  });

  it("the numeric keypad's decimal key types the locale's mark", () => {
    setup({ locale: "fr", defaultValue: "12" });
    act(() => field().focus());
    field().setSelectionRange(2, 2);
    expect(fireEvent.keyDown(field(), { key: ".", code: "NumpadDecimal" })).toBe(false);
    expect(field()).toHaveValue("12,");
    expect(fireEvent.keyDown(field(), { key: ".", code: "Period" })).toBe(true);
  });
});

describe("NumberInput: focus and typing at awkward moments (D178)", () => {
  it("keeps the number when onValueChange moves the focus on", async () => {
    const user = userEvent.setup();
    const next = createRef<HTMLInputElement>();
    render(
      <form data-testid="form">
        <NumberInput aria-label="Amount" locale="en" name="amount" onValueChange={(value) => value === "1234" && next.current!.focus()} />
        <input ref={next} aria-label="Next" />
      </form>,
    );
    await user.type(field(), "1234");
    expect(next.current).toHaveFocus();
    expect(field()).toHaveValue("1,234");
    expect(new FormData(screen.getByTestId<HTMLFormElement>("form")).get("amount")).toBe("1234");
  });

  it("groups when the caller's Enter leaves the field", async () => {
    const { user } = setup({ onKeyDown: (event) => event.key === "Enter" && event.currentTarget.blur() });
    await user.type(field(), "1234567{Enter}");
    expect(field()).toHaveValue("1,234,567");
  });

  it("can be typed in when readOnly goes while it has the focus", async () => {
    const user = userEvent.setup();
    const props = { "aria-label": "Amount", locale: "en", defaultValue: "1234567" };
    const { rerender } = render(<NumberInput {...props} readOnly />);
    await user.tab();
    expect(field()).toHaveValue("1,234,567");
    rerender(<NumberInput {...props} />);
    expect(field()).toHaveFocus();
    expect(field()).toHaveValue("1234567");
  });

  it("disabled while it has the focus, it is left: some browsers fire no blur", async () => {
    const user = userEvent.setup();
    const onProblemChange = vi.fn();
    const props = { "aria-label": "Amount", locale: "en", max: 100, onProblemChange: firstArgs(1, onProblemChange) };
    const { rerender } = render(<NumberInput {...props} />);
    await user.type(field(), "1234");
    expect(onProblemChange).not.toHaveBeenCalled();
    rerender(<NumberInput {...props} disabled />);
    expect(field()).toHaveValue("1,234");
    expect(onProblemChange.mock.calls).toEqual([["too-high"]]);
  });

  it("text filled in without focus, as a password manager does, is settled at once", () => {
    const { onValueChange, onProblemChange } = setup({ max: 100 });
    fireEvent.change(field(), { target: { value: "1500" } });
    expect(field()).toHaveValue("1,500");
    expect(onValueChange.mock.calls).toEqual([["1500", "too-high"]]);
    expect(onProblemChange.mock.calls).toEqual([["too-high"]]);
  });

  it.each(["contextmenu", "dragend", "keydown"])("a press that ends in %s and no mouseup still ungroups", (type) => {
    setup({ defaultValue: "1234567" });
    fireEvent.mouseDown(field());
    act(() => field().focus());
    expect(field()).toHaveValue("1,234,567");
    fireEvent(field(), new Event(type, { bubbles: true }));
    expect(field()).toHaveValue("1234567");
  });

  describe("before React is there to hear of it", () => {
    const hydrate = (props: NumberInputProps, before: (input: HTMLInputElement) => void) => {
      const app = <NumberInput aria-label="Amount" locale="en" name="amount" {...props} />;
      const container = document.body.appendChild(document.createElement("div"));
      container.innerHTML = renderToString(app);
      before(container.querySelector<HTMLInputElement>("[type=text]")!);
      let root: ReturnType<typeof hydrateRoot>;
      act(() => {
        root = hydrateRoot(container, app);
      });
      return () => {
        act(() => root.unmount());
        container.remove();
      };
    };

    it("a focused field is being edited", () => {
      const done = hydrate({ defaultValue: "1234567" }, (input) => input.focus());
      expect(field()).toHaveValue("1234567");
      done();
    });

    it("typed text is kept and reported", () => {
      const onValueChange = vi.fn();
      const done = hydrate({ defaultValue: "1234567", onValueChange: firstArgs(2, onValueChange) }, (input) => {
        input.focus();
        input.value = "42";
      });
      expect(field()).toHaveValue("42");
      expect(onValueChange.mock.calls).toEqual([["42", null]]);
      act(() => field().blur());
      expect(field()).toHaveValue("42");
      done();
    });

    it("an untouched field reports nothing", () => {
      const onValueChange = vi.fn();
      const done = hydrate({ defaultValue: "1234567", onValueChange: firstArgs(2, onValueChange) }, () => {});
      expect(field()).toHaveValue("1,234,567");
      expect(onValueChange).not.toHaveBeenCalled();
      done();
    });
  });

  it("refuses two numbers pasted from two lines, and takes one with its line break", async () => {
    const { user, onValueChange } = setup();
    await user.click(field());
    await user.paste("100\r\n200\r\n");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "unreadable");
    await user.clear(field());
    await user.paste("1,234\r\n");
    expect(onValueChange).toHaveBeenLastCalledWith("1234", null);
  });

  it("takes a paste event a script made without clipboard data", () => {
    const failed = vi.fn((event: Event) => event.preventDefault());
    window.addEventListener("error", failed);
    setup({ defaultValue: "12" });
    fireEvent(field(), new Event("paste", { bubbles: true, cancelable: true }));
    window.removeEventListener("error", failed);
    expect(failed).not.toHaveBeenCalled();
    expect(field()).toHaveValue("12");
  });

  it("an empty problemMessage still stops the submit", () => {
    setup({ defaultValue: "120", max: 100, problemMessage: () => "" });
    expect(field().validationMessage).toBe("Enter a lower number.");
  });
});
