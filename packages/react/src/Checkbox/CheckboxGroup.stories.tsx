import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Field } from "../Field/Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { Checkbox } from "./Checkbox.js";
import { CheckboxGroup } from "./CheckboxGroup.js";

const meta: Meta<typeof CheckboxGroup> = {
  title: "Components/CheckboxGroup",
  component: CheckboxGroup,
};
export default meta;
type Story = StoryObj<typeof CheckboxGroup>;

const options = (
  <>
    <Checkbox value="email" description="To the address on your account.">Email</Checkbox>
    <Checkbox value="sms">Text message</Checkbox>
    <Checkbox value="push">Push notification</Checkbox>
  </>
);

/** D199: the ticked boxes are one list of values, in a Field that names, describes and checks them. */
export const InAField: Story = {
  render: () => (
    <FieldStack>
      <Field group label="Notify me by">
        <CheckboxGroup defaultValue={["email"]}>{options}</CheckboxGroup>
      </Field>
      <Field group label="Notify me by" error="Pick at least one." required>
        <CheckboxGroup>{options}</CheckboxGroup>
      </Field>
      <Field group label="Weekdays">
        <CheckboxGroup orientation="horizontal" defaultValue={["mon", "wed"]}>
          <Checkbox value="mon">Mon</Checkbox>
          <Checkbox value="tue">Tue</Checkbox>
          <Checkbox value="wed">Wed</Checkbox>
        </CheckboxGroup>
      </Field>
    </FieldStack>
  ),
};

function Form() {
  const [sent, setSent] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSent(new FormData(event.currentTarget).getAll("by").join(", "));
      }}
    >
      <FieldStack>
        <Field label="Notify me by" description="Pick one or more." required>
          <CheckboxGroup name="by">{options}</CheckboxGroup>
        </Field>
        <Button type="submit">Save</Button>
        <output>{sent}</output>
      </FieldStack>
    </form>
  );
}

/** A required group stops a native submit until one box is ticked. */
export const InAForm: Story = { render: () => <Form /> };
