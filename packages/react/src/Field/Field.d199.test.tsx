import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { CheckboxGroup } from "../Checkbox/CheckboxGroup.js";
import { Input } from "../Input/Input.js";
import { Radio } from "../RadioGroup/Radio.js";
import { RadioGroup } from "../RadioGroup/RadioGroup.js";
import { Segment } from "../SegmentedControl/Segment.js";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.js";
import { Field } from "./Field.js";

const press = (text = "Range") => userEvent.click(screen.getByText(text));

describe("a press on a Field's label (D199)", () => {
  it("focuses the chosen radio, and chooses nothing", async () => {
    const onValueChange = vi.fn();
    render(
      <Field label="Range">
        <RadioGroup value="b" onValueChange={onValueChange}>
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      </Field>,
    );
    await press();
    expect(screen.getByRole("radio", { name: "B" })).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("focuses the first enabled radio when none is chosen", async () => {
    render(
      <Field label="Range">
        <RadioGroup>
          <Radio value="a" disabled>A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      </Field>,
    );
    await press();
    expect(screen.getByRole("radio", { name: "B" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "B" })).not.toBeChecked();
  });

  it("focuses the segment that holds the tab stop", async () => {
    const onValueChange = vi.fn();
    render(
      <Field label="Range">
        <SegmentedControl value="b" onValueChange={onValueChange}>
          <Segment value="a">A</Segment>
          <Segment value="b">B</Segment>
        </SegmentedControl>
      </Field>,
    );
    await press();
    expect(screen.getByRole("radio", { name: "B" })).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("focuses the first box of a CheckboxGroup, and ticks nothing", async () => {
    render(
      <Field label="Range">
        <CheckboxGroup defaultValue={["b"]}>
          <Checkbox value="a">A</Checkbox>
          <Checkbox value="b">B</Checkbox>
        </CheckboxGroup>
      </Field>,
    );
    await press();
    expect(screen.getByRole("checkbox", { name: "A" })).toHaveFocus();
    expect(screen.getByRole("checkbox", { name: "A" })).not.toBeChecked();
  });

  it("leaves the label to an Input beside the group", async () => {
    render(
      <Field label="Range">
        <RadioGroup>
          <Radio value="a">A</Radio>
        </RadioGroup>
        <Input placeholder="Since" />
      </Field>,
    );
    await press();
    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("leaves alone a button in the label, and a press a handler prevented", async () => {
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
    render(
      <Field label={<>Range <button type="button">Help</button> <span onClick={onClick}>held</span></>}>
        <RadioGroup>
          <Radio value="a">A</Radio>
        </RadioGroup>
      </Field>,
    );
    await press("Help");
    expect(screen.getByRole("button")).toHaveFocus();
    await press("held");
    expect(onClick).toHaveBeenCalled();
    expect(screen.getByRole("radio")).not.toHaveFocus();
  });

  it("does nothing when the press selected the label's text, as the browser", () => {
    render(
      <Field label="Range">
        <RadioGroup>
          <Radio value="a">A</Radio>
        </RadioGroup>
      </Field>,
    );
    const label = screen.getByText("Range");
    document.getSelection()!.selectAllChildren(label);
    fireEvent.click(label);
    expect(screen.getByRole("radio")).not.toHaveFocus();
    document.getSelection()!.removeAllRanges();
    fireEvent.click(label);
    expect(screen.getByRole("radio")).toHaveFocus();
  });
});
