import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "./Field.js";
import { Input } from "../Input/Input.js";

// What a real press does is in apps/storybook/vr/field-press.interaction.spec.ts:
// it needs layout, and events that are the browser's own.

function Form() {
  const [error, setError] = useState<string>();
  return (
    <>
      <Field label="Amount" description="In euros." error={error}>
        <Input onBlur={() => setError("Enter an amount.")} />
      </Field>
      <button>Send</button>
    </>
  );
}

describe("a press that takes the focus out of a Field", () => {
  it("does not hold the error back when a test makes the press and never ends it", async () => {
    render(<Form />);
    screen.getByLabelText("Amount").focus();
    await userEvent.pointer({ keys: "[MouseLeft>]", target: screen.getByRole("button") });
    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
    expect(screen.queryByText("In euros.")).toBeNull();
  });

  it("nor after a lone mousedown", () => {
    render(<Form />);
    const input = screen.getByLabelText("Amount");
    input.focus();
    fireEvent.mouseDown(screen.getByRole("button"));
    fireEvent.blur(input);
    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
  });
});
