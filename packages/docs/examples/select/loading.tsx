import { Field, Select } from "@handamade/psi-react";

export default function SelectLoading() {
  return (
    <Field label="Plan" description="Billed monthly">
      <Select loading defaultValue="">
        <option value="" disabled>Choose a plan</option>
      </Select>
    </Field>
  );
}
