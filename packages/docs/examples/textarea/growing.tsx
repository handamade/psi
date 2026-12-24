import { Field, Textarea } from "@handamade/psi-react";

export default function TextareaGrowing() {
  return (
    <Field label="Message" description="Grows from two rows to eight, then scrolls.">
      <Textarea rows={2} maxRows={8} />
    </Field>
  );
}
