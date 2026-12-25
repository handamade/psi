import { useState } from "react";
import { Combobox, Field } from "@handamade/psi-react";
import type { ComboboxOption } from "@handamade/psi-react";

const warehouses: ComboboxOption[] = [
  { value: "any", label: "Any warehouse" },
  { value: "ams", label: "Amsterdam", group: "Europe" },
  { value: "ber", label: "Berlin", group: "Europe" },
  { value: "blr", label: "Bengaluru", group: "Asia" },
  { value: "osa", label: "Osaka", group: "Asia" },
];

/** `group` puts options under a heading; an option without one comes first. */
export default function ComboboxGroups() {
  const [warehouse, setWarehouse] = useState<string | null>("ber");
  return (
    <Field label="Ships from" controlWidth={240}>
      <Combobox options={warehouses} value={warehouse} onValueChange={setWarehouse} />
    </Field>
  );
}
