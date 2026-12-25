import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { Radio } from "../RadioGroup/Radio.js";
import { RadioGroup } from "../RadioGroup/RadioGroup.js";
import { Switch } from "../Switch/Switch.js";
import { Checkbox } from "./Checkbox.js";

describe.each([
  ["Checkbox", Checkbox, "checkbox"],
  ["Switch", Switch, "switch"],
] as const)("%s: description (D199, D211)", (_name, Choice, role) => {
  it("is read as the description, not the name, and a press on it changes the state", async () => {
    render(<Choice description="Every Monday">Weekly summary</Choice>);
    const input = screen.getByRole(role, { name: "Weekly summary" });
    expect(input).toHaveAccessibleDescription("Every Monday");
    expect(screen.getByLabelText("Weekly summary")).toBe(input);
    await userEvent.click(screen.getByText("Every Monday"));
    expect(input).toBeChecked();
  });

  it("in a Field: both labels name it, both lines describe it", () => {
    render(<Field label="Mail" error="Pick one."><Choice description="Every Monday">Summary</Choice></Field>);
    expect(screen.getByRole(role, { name: "Mail Summary" })).toHaveAccessibleDescription("Pick one. Every Monday");
  });

  it("in a group Field: its own label names it", () => {
    render(<Field group label="Mail"><Choice description="Every Monday">Summary</Choice></Field>);
    expect(screen.getByRole(role, { name: "Summary" })).toHaveAccessibleDescription("Every Monday");
  });

  it("a caller's name and description stand", () => {
    render(<><Choice aria-label="Mine" aria-describedby="more" description="Every Monday">Summary</Choice><p id="more">More</p></>);
    expect(screen.getByRole(role, { name: "Mine" })).toHaveAccessibleDescription("Every Monday More");
  });

  it("without one, nothing is added", () => {
    render(<><Choice>Summary</Choice><Choice description="">Other</Choice></>);
    for (const input of screen.getAllByRole(role)) {
      expect(input).not.toHaveAttribute("aria-labelledby");
      expect(input).not.toHaveAttribute("aria-describedby");
    }
  });
});

describe("Radio: description (D199)", () => {
  it("is the same", async () => {
    render(
      <RadioGroup aria-label="Plan">
        <Radio value="solo" description="One seat">Solo</Radio>
        <Radio value="team">Team</Radio>
      </RadioGroup>,
    );
    const radio = screen.getByRole("radio", { name: "Solo" });
    expect(radio).toHaveAccessibleDescription("One seat");
    expect(screen.getByRole("radio", { name: "Team" })).not.toHaveAttribute("aria-labelledby");
    await userEvent.click(screen.getByText("One seat"));
    expect(radio).toBeChecked();
  });
});
