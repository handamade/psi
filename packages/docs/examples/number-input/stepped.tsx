import { Field, NumberInput } from "@handamade/psi-react";

export default function NumberInputStepped() {
  return (
    <Field label="Exchange rate" description="Arrow keys change it by 0.0001.">
      <NumberInput locale="en" step="0.0001" min={0} grouping={false} defaultValue="1.08500" />
    </Field>
  );
}
