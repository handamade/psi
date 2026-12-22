import { useState } from "react";
import { Field, NumberInput, type NumberInputProblem } from "@handamade/psi-react";

const words: Record<NumberInputProblem, string> = {
  unreadable: "Enter a number, such as 12.5.",
  "too-precise": "Use at most two decimal places.",
  "too-low": "Enter 0 or more.",
  "too-high": "Enter 100 or less.",
};

export default function NumberInputBasic() {
  // A decimal string, exactly as stored: "80.00".
  const [threshold, setThreshold] = useState<string | null>("80.00");
  const [problem, setProblem] = useState<NumberInputProblem | null>(null);

  return (
    <Field label="Completion threshold" description="From 0 to 100." error={problem && words[problem]}>
      <NumberInput
        name="threshold"
        locale="en"
        unit="%"
        fractionDigits={2}
        min={0}
        max={100}
        value={threshold}
        onValueChange={setThreshold}
        onProblemChange={setProblem}
      />
    </Field>
  );
}
