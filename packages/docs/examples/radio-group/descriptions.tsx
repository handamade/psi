import { Field, Radio, RadioGroup } from "@handamade/psi-react";

export default function RadioGroupDescriptions() {
  return (
    <Field label="Delivery" group>
      <RadioGroup name="delivery" defaultValue="standard">
        <Radio value="pickup" description="Ready in two hours.">
          Pick up
        </Radio>
        <Radio value="standard" description="Arrives in three to five working days.">
          Standard
        </Radio>
      </RadioGroup>
    </Field>
  );
}
