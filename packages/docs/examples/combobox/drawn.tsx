import { useState } from "react";
import { Combobox, Field } from "@handamade/psi-react";
import type { ComboboxOption } from "@handamade/psi-react";

const currencies: ComboboxOption[] = [
  { value: "EUR", label: "Euro", description: "EUR" },
  { value: "JPY", label: "Japanese yen", description: "JPY" },
  { value: "PLN", label: "Polish zloty", description: "PLN" },
  { value: "GBP", label: "Pound sterling", description: "GBP" },
];

/** Typing finds the name or the code. */
const byNameOrCode = ({ label, description }: ComboboxOption, text: string) =>
  `${label} ${description}`.toLowerCase().includes(text.trim().toLowerCase());

/** `renderOption` draws an option; its `label` and `description` are still what is typed, shown and read out. */
export default function ComboboxDrawn() {
  const [currency, setCurrency] = useState<string | null>("JPY");
  return (
    <Field label="Currency" controlWidth={240}>
      <Combobox
        options={currencies}
        filter={byNameOrCode}
        value={currency}
        onValueChange={setCurrency}
        openOnPress
        renderOption={({ label, description }) => (
          <span style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            {label}
            <span className="psi-fg-secondary">{description}</span>
          </span>
        )}
      />
    </Field>
  );
}
