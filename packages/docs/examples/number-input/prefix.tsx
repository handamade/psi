import { Field, NumberInput } from "@handamade/psi-react";

export default function NumberInputPrefix() {
  return (
    <Field label="Price per tonne" description="In pounds.">
      <NumberInput locale="en-GB" prefix="£" unit="/ t" unitLabel="per tonne" fractionDigits={2} min={0} defaultValue="1250.00" />
    </Field>
  );
}
