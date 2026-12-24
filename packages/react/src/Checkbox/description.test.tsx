import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { Radio } from "../RadioGroup/Radio.js";
import { RadioGroup } from "../RadioGroup/RadioGroup.js";
import { Checkbox } from "./Checkbox.js";

describe("an option's description (D199)", () => {
  it("Checkbox: is read as the description, not the name, and a press on it ticks the box", async () => {
    render(<Checkbox description="Every Monday">Weekly summary</Checkbox>);
    const box = screen.getByRole("checkbox", { name: "Weekly summary" });
    expect(box).toHaveAccessibleDescription("Every Monday");
    expect(screen.getByLabelText("Weekly summary")).toBe(box);
    await userEvent.click(screen.getByText("Every Monday"));
    expect(box).toBeChecked();
  });

  it("Checkbox in a Field: both labels name it, both lines describe it", () => {
    render(<Field label="Mail" error="Pick one."><Checkbox description="Every Monday">Summary</Checkbox></Field>);
    const box = screen.getByRole("checkbox", { name: "Mail Summary" });
    expect(box).toHaveAccessibleDescription("Pick one. Every Monday");
  });

  it("Checkbox: a caller's name and description stand", () => {
    render(<><Checkbox aria-label="Mine" aria-describedby="more" description="Every Monday">Summary</Checkbox><p id="more">More</p></>);
    expect(screen.getByRole("checkbox", { name: "Mine" })).toHaveAccessibleDescription("Every Monday More");
  });

  it("without one, nothing is added", () => {
    render(<><Checkbox>Summary</Checkbox><Checkbox description="">Other</Checkbox></>);
    for (const box of screen.getAllByRole("checkbox")) {
      expect(box).not.toHaveAttribute("aria-labelledby");
      expect(box).not.toHaveAttribute("aria-describedby");
    }
  });

  it("Radio: the same", async () => {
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
