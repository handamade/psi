import { StrictMode, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NumberInput } from "./NumberInput.js";
import type { NumberInputProblem, NumberInputProps } from "./NumberInput.js";

/** The text beside the problem, and why a problem shows or goes (D210). */
const field = () => screen.getByRole<HTMLInputElement>("textbox");
const setup = (props: NumberInputProps = {}) => {
  const onValueChange = vi.fn();
  const onProblemChange = vi.fn();
  const all = { "aria-label": "Share", locale: "en", onValueChange, onProblemChange };
  const { rerender } = render(<NumberInput {...all} {...props} />);
  return { user: userEvent.setup(), onValueChange, onProblemChange, again: (next: NumberInputProps) => rerender(<NumberInput {...all} {...props} {...next} />) };
};

describe("NumberInput onValueChange: the text", () => {
  it("is what stands in the field, readable or not", async () => {
    const { user, onValueChange } = setup({ fractionDigits: 2 });
    await user.type(field(), "1.5");
    expect(onValueChange).toHaveBeenLastCalledWith("1.50", null, "1.5");
    await user.type(field(), "x");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "unreadable", "1.5x");
  });

  it("adds no call: from one unreadable text to the next only onChange runs", async () => {
    const onChange = vi.fn((event: { target: { value: string } }) => event.target.value);
    const { user, onValueChange } = setup({ onChange });
    await user.type(field(), "ab");
    expect(onValueChange.mock.calls).toEqual([[null, "unreadable", "a"]]);
    expect(onChange.mock.results.map((r) => r.value)).toEqual(["a", "ab"]);
  });

  it("is empty for an emptied field, and written out after a form reset", async () => {
    const onValueChange = vi.fn();
    render(<form><NumberInput aria-label="Share" locale="en" defaultValue="1250" onValueChange={onValueChange} /></form>);
    const user = userEvent.setup();
    await user.clear(field());
    expect(onValueChange).toHaveBeenLastCalledWith(null, null, "");
    await user.tab();
    act(() => document.querySelector("form")!.reset());
    await vi.waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith("1250", null, "1,250"));
  });

  it("is given for what was typed before React was there, where onChange is not called", async () => {
    const [onValueChange, onProblemChange, onChange] = [vi.fn(), vi.fn(), vi.fn()];
    const ui = <NumberInput aria-label="Share" locale="en" onValueChange={onValueChange} onProblemChange={onProblemChange} onChange={onChange} />;
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(ui);
    container.querySelector("input")!.value = "abc";
    const root = await act(async () => hydrateRoot(container, ui));
    expect(onValueChange.mock.calls).toEqual([[null, "unreadable", "abc"]]);
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "typed"]]);
    expect(onChange).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });
});

describe("NumberInput onProblemChange: the reason", () => {
  it("left", async () => {
    const { user, onProblemChange } = setup();
    await user.type(field(), "a");
    await user.tab();
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "left"]]);
  });

  it("entered, and leaving after it is no second call", async () => {
    const { user, onProblemChange } = setup();
    await user.type(field(), "a{Enter}");
    await user.tab();
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "entered"]]);
  });

  it("left, for a field that is disabled while a number is typed", async () => {
    const { user, onProblemChange, again } = setup();
    await user.type(field(), "x");
    again({ disabled: true });
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "left"]]);
  });

  it("set, for a number of places that changes", () => {
    const { onProblemChange, again } = setup({ defaultValue: "1.234", locale: "en" });
    again({ maxFractionDigits: 2, locale: "de" });
    expect(onProblemChange.mock.calls).toEqual([["too-precise", "set"]]);
  });

  describe("said each time the field is left and not at Enter, as in the Forms guide", () => {
    const spoken = vi.fn();
    function Said(props: NumberInputProps) {
      const [problem, setProblem] = useState<NumberInputProblem | null>(null);
      return (
        <NumberInput
          aria-label="Share"
          locale="en"
          {...props}
          onProblemChange={(next, reason) => {
            setProblem(next);
            if (next && reason === "left") spoken(next);
          }}
          onBlur={() => {
            if (problem) spoken(problem);
          }}
        />
      );
    }
    const leave = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(field());
      await user.tab();
    };
    beforeEach(() => spoken.mockClear());

    it("after typing, after Enter, and again", async () => {
      render(<Said />);
      const user = userEvent.setup();
      await user.type(field(), "x");
      await user.tab();
      expect(spoken.mock.calls).toEqual([["unreadable"]]);
      await leave(user);
      expect(spoken).toHaveBeenCalledTimes(2);
      await user.clear(field());
      await user.type(field(), "y{Enter}");
      expect(spoken).toHaveBeenCalledTimes(2);
      await user.tab();
      expect(spoken).toHaveBeenCalledTimes(3);
      await user.clear(field());
      await user.type(field(), "5");
      await user.tab();
      expect(spoken).toHaveBeenCalledTimes(3);
    });

    it("for a problem that came from the app", async () => {
      const { rerender } = render(<Said defaultValue="150" max={200} />);
      const user = userEvent.setup();
      await leave(user);
      expect(spoken).not.toHaveBeenCalled();
      rerender(<Said defaultValue="150" max={100} />);
      await leave(user);
      expect(spoken.mock.calls).toEqual([["too-high"]]);
    });

    it("and not for a field the app has emptied", async () => {
      const { rerender } = render(<Said value="" />);
      const user = userEvent.setup();
      await user.type(field(), "x");
      rerender(<Said value={null} />);
      await user.tab();
      expect(field()).toHaveValue("");
      expect(spoken).not.toHaveBeenCalled();
    });
  });

  it("typed, for an edit that solves the problem on show or makes it another", async () => {
    const { user, onProblemChange } = setup({ min: 20 });
    await user.type(field(), "a{Enter}{Backspace}3");
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "entered"], [null, "typed"]]);
    await user.type(field(), "{Enter}x");
    expect(onProblemChange.mock.calls.slice(2)).toEqual([["too-low", "entered"], ["unreadable", "typed"]]);
  });

  it("typed, for a field filled in without the focus", () => {
    const { onProblemChange } = setup();
    fireEvent.change(field(), { target: { value: "abc" } });
    expect(onProblemChange.mock.calls).toEqual([["unreadable", "typed"]]);
  });

  it("set, for a value that arrives with a problem, at first and later", () => {
    const { onProblemChange, again } = setup({ value: "120", max: 100 });
    expect(onProblemChange.mock.calls).toEqual([["too-high", "set"]]);
    again({ value: "50" });
    again({ value: "130" });
    expect(onProblemChange.mock.calls.slice(1)).toEqual([[null, "set"], ["too-high", "set"]]);
  });

  it("set, for a limit that changes long after the field was left", async () => {
    const { user, onProblemChange, again } = setup({ defaultValue: "50" });
    await user.type(field(), "0");
    await user.tab();
    expect(onProblemChange).not.toHaveBeenCalled();
    again({ max: 100 });
    expect(onProblemChange.mock.calls).toEqual([["too-high", "set"]]);
  });

  it("set, for a limit that changes while the field has the focus, after Enter found nothing wrong", async () => {
    const { user, onProblemChange, again } = setup({ defaultValue: "50" });
    await user.type(field(), "0{Enter}");
    again({ max: 100 });
    expect(onProblemChange.mock.calls).toEqual([["too-high", "set"]]);
  });

  it("is the reader's own in a controlled field, which answers each edit", async () => {
    const onProblemChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState<string | null>(null);
      return (
        <NumberInput
          aria-label="Share"
          max={100}
          value={value}
          onValueChange={(next, problem) => setValue(problem === "unreadable" ? "" : next)}
          onProblemChange={onProblemChange}
        />
      );
    }
    render(<StrictMode><Controlled /></StrictMode>);
    const user = userEvent.setup();
    await user.type(field(), "120");
    await user.tab();
    await user.clear(field());
    await user.type(field(), "x{Enter}");
    expect(onProblemChange.mock.calls).toEqual([["too-high", "left"], [null, "typed"], ["unreadable", "entered"]]);
  });
});
