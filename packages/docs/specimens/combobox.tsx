import { Combobox, type ComboboxOption } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Combobox, "size" | "error" | "disabled" | "clearable">;

const options: ComboboxOption[] = [
  { value: "ber", label: "Berlin" },
  { value: "osl", label: "Oslo" },
];

export default defineSpecimen<P>({
  columns: "size",
  extras: { error: { error: true }, disabled: { disabled: true }, clearable: { clearable: true } },
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Combobox aria-label="City" options={options} defaultValue="ber" {...props} />
    </div>
  ),
});
