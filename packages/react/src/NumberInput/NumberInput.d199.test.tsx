import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { NumberInput, type NumberInputProps } from "./NumberInput.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

const field = () => screen.getByRole<HTMLInputElement>("textbox");
const box = () => field().parentElement!;
const red = () => box().className.includes("error");
const type = async (text: string) => {
  const user = userEvent.setup();
  await user.type(field(), text);
  await user.tab();
};
const setup = (props: NumberInputProps = {}) => render(<NumberInput aria-label="Share" locale="en" {...props} />);

describe("NumberInput showProblem (D199)", () => {
  it("marks itself for a problem once it is left, as before", async () => {
    setup({ max: 100 });
    await type("101");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(red()).toBe(true);
  });

  it("does not mark itself when false, and reports as before", async () => {
    const onValueChange = vi.fn();
    const onProblemChange = vi.fn();
    setup({ max: 100, showProblem: false, onValueChange: firstArgs(2, onValueChange), onProblemChange: firstArgs(1, onProblemChange) });
    await type("101");
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(red()).toBe(false);
    expect(onValueChange).toHaveBeenLastCalledWith("101", "too-high");
    expect(onProblemChange).toHaveBeenLastCalledWith("too-high");
    // A native form is still stopped.
    expect(field().validationMessage).toBe("Enter a lower number.");
  });

  it("marks itself once the form turns it on", async () => {
    const { rerender } = setup({ max: 100, showProblem: false });
    await type("101");
    rerender(<NumberInput aria-label="Share" locale="en" max={100} showProblem />);
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(red()).toBe(true);
  });

  it("still shows the error it is given", () => {
    render(
      <Field label="Share" error="Enter a share.">
        <NumberInput locale="en" showProblem={false} />
      </Field>,
    );
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(red()).toBe(true);
  });

  it("shows a held error at submission, and lets it go when solved", async () => {
    function Form() {
      const [submitted, setSubmitted] = useState(false);
      return (
        <form noValidate onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }}>
          <NumberInput aria-label="Share" locale="en" max={100} showProblem={submitted} />
          <button>Save</button>
        </form>
      );
    }
    render(<Form />);
    const user = userEvent.setup();
    await user.type(field(), "101");
    await user.tab();
    expect(red()).toBe(false);
    await user.click(screen.getByRole("button"));
    expect(red()).toBe(true);
    await user.type(field(), "{Backspace}");
    expect(red()).toBe(false);
  });
});

describe("NumberInput maxFractionDigits (D199)", () => {
  it.each([
    ["25", "25"],
    ["25.5", "25.5"],
    ["25.50", "25.50"],
    ["57.01", "57.01"],
    ["5.100", "5.10"],
    [".5", "0.5"],
  ])("takes %s as %s, with no zeros added", async (typed, value) => {
    const onValueChange = vi.fn();
    const onProblemChange = vi.fn();
    setup({ maxFractionDigits: 2, onValueChange: firstArgs(2, onValueChange), onProblemChange: firstArgs(1, onProblemChange) });
    await type(typed);
    expect(onValueChange).toHaveBeenLastCalledWith(value, null);
    expect(field()).toHaveValue(value);
    expect(onProblemChange).not.toHaveBeenCalled();
  });

  it("reports one place too many, and never rounds", async () => {
    const onValueChange = vi.fn();
    const onProblemChange = vi.fn();
    setup({ maxFractionDigits: 2, onValueChange: firstArgs(2, onValueChange), onProblemChange: firstArgs(1, onProblemChange) });
    await type("5.123");
    expect(onValueChange).toHaveBeenLastCalledWith("5.123", "too-precise");
    expect(onProblemChange).toHaveBeenLastCalledWith("too-precise");
    expect(field()).toHaveValue("5.123");
  });

  it("is a most beside fractionDigits, which is then a least", async () => {
    const onValueChange = vi.fn();
    setup({ fractionDigits: 2, maxFractionDigits: 4, onValueChange: firstArgs(2, onValueChange) });
    await type("1.5");
    expect(field()).toHaveValue("1.50");
    await userEvent.clear(field());
    await type("1.2345");
    expect(onValueChange).toHaveBeenLastCalledWith("1.2345", null);
    await userEvent.clear(field());
    await type("1.23456");
    expect(onValueChange).toHaveBeenLastCalledWith("1.23456", "too-precise");
  });

  it("counts as fractionDigits when it is lower", async () => {
    const onProblemChange = vi.fn();
    setup({ fractionDigits: 2, maxFractionDigits: 1, onProblemChange: firstArgs(1, onProblemChange) });
    await type("5");
    expect(field()).toHaveValue("5.00");
    expect(onProblemChange).not.toHaveBeenCalled();
  });

  it("keeps a given value as it is written", () => {
    setup({ maxFractionDigits: 2, value: "25" });
    expect(field()).toHaveValue("25");
  });

  it("asks for the pad with digits only when it is 0", () => {
    setup({ maxFractionDigits: 0, min: 0 });
    expect(field()).toHaveAttribute("inputmode", "numeric");
  });
});

describe("NumberInput found by its name (D199)", () => {
  const named = (form: HTMLFormElement) => form.elements.namedItem("share") as HTMLInputElement;

  it("focus sent to the named input reaches the visible one", () => {
    render(<form data-testid="form"><NumberInput aria-label="Share" locale="en" name="share" defaultValue="1234.5" /></form>);
    const form = screen.getByTestId<HTMLFormElement>("form");
    named(form).focus();
    expect(field()).toHaveFocus();
    expect(new FormData(form).getAll("share")).toEqual(["1234.5"]);
  });

  it("passes the options on", () => {
    render(<form data-testid="form"><NumberInput aria-label="Share" locale="en" name="share" /></form>);
    const focus = vi.spyOn(field(), "focus");
    named(screen.getByTestId<HTMLFormElement>("form")).focus({ preventScroll: true });
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});
