import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NumberInput } from "./NumberInput.js";
import { notationOf, readNumber } from "./notation.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";

const field = () => screen.getByRole<HTMLInputElement>("textbox");

describe("NumberInput prefix (D210)", () => {
  it("stands before the number and is described before the unit", () => {
    render(<NumberInput aria-label="Price" prefix="$" unit="/ kg" unitLabel="per kilogram" defaultValue="1250" locale="en" />);
    expect(field()).toHaveAccessibleName("Price");
    expect(field()).toHaveAccessibleDescription("$ per kilogram");
    expect(field().compareDocumentPosition(screen.getByText("$")) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it("takes an icon, which has a meaning of its own", () => {
    render(<NumberInput aria-label="Price" prefix={<svg data-testid="icon" />} />);
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    expect(field()).not.toHaveAccessibleDescription();
  });

  it("draws nothing for false or an empty string", () => {
    const { container } = render(<NumberInput aria-label="Price" prefix={false} />);
    expect(container.querySelector("span")).toBeNull();
  });

  it("may be typed with the number", async () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="Price" prefix="$" locale="en" onValueChange={firstArgs(2, onValueChange)} />);
    const user = userEvent.setup();
    await user.click(field());
    await user.paste("-$1,250.50");
    expect(onValueChange).toHaveBeenLastCalledWith("-1250.50", null);
    await user.tab();
    expect(field()).toHaveValue("-1,250.50");
  });

  it.each([
    ["$5", "5"],
    ["$ 5", "5"],
    ["-$5", "-5"],
    ["- $5", "-5"],
    ["$-5", "-5"],
    ["$+5", "5"],
    ["$5 kg", "5"],
    ["-$-5", null],
    ["$$5", null],
    ["$", null],
    ["5$", null],
    ["€5", null],
  ])("reads %s as %s", (text, value) => {
    expect(readNumber(text, notationOf("en"), { grouping: true, prefix: "$", unit: "kg" })).toBe(value);
  });
});

describe("NumberInput: emptied from outside (D210)", () => {
  function App({ map = (next: string | null) => next }: { map?: (next: string | null) => string | null }) {
    const [value, setValue] = useState<string | null>(null);
    return (
      <>
        <NumberInput aria-label="Share" locale="en" value={value} onValueChange={(next) => setValue(map(next))} />
        <button onClick={() => setValue("")}>Empty</button>
        <button onClick={() => setValue(null)}>Null</button>
      </>
    );
  }

  it('"" empties a field that cannot be read, also while it has the focus', async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.type(field(), "1,5");
    await user.tab();
    expect(field()).toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByText("Null"));
    expect(field()).toHaveValue("1,5");
    await user.click(screen.getByText("Empty"));
    expect(field()).toHaveValue("");
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(field()).toBeValid();
    await user.type(field(), "x");
    fireEvent.click(screen.getByText("Empty"));
    expect(field()).toHaveValue("");
  });

  it("an app that writes null as \"\" can still type a minus", async () => {
    render(<App map={(next) => next ?? ""} />);
    const user = userEvent.setup();
    await user.type(field(), "-");
    expect(field()).toHaveValue("-");
    await user.type(field(), "5");
    expect(field()).toHaveValue("-5");
  });
});

describe("NumberInput: an input method (D210)", () => {
  it("leaves Enter with key code 229 alone", async () => {
    const onProblemChange = vi.fn();
    render(<NumberInput aria-label="Share" locale="en" onProblemChange={firstArgs(1, onProblemChange)} />);
    await userEvent.type(field(), "x");
    fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 });
    expect(onProblemChange).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: "Enter", keyCode: 13 });
    expect(onProblemChange).toHaveBeenLastCalledWith("unreadable");
  });
});
