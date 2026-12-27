import { useState } from "react";
import { Combobox, Field } from "@handamade/psi-react";
import type { ComboboxOption } from "@handamade/psi-react";

const products: ComboboxOption[] = Array.from({ length: 5000 }, (_, i) => ({
  value: `sku-${i + 1}`,
  label: `Part ${i + 1}`,
}));

/** `manyOptions` draws only the options in view, so 5,000 of them open and filter at once. */
export default function ComboboxMany() {
  const [product, setProduct] = useState<string | null>("sku-3000");
  return (
    <Field label="Product" controlWidth={240}>
      <Combobox manyOptions options={products} value={product} onValueChange={setProduct} />
    </Field>
  );
}
