import { Field, FieldStack, Input } from "@handamade/psi-react";

export default function InputClearAndPassword() {
  return (
    <FieldStack>
      <Field label="Address">
        <Input prefix="https://" suffix=".example.com" defaultValue="shop" />
      </Field>
      <Field label="Search orders">
        <Input type="search" clearable defaultValue="Order 1042" />
      </Field>
      <Field label="Password" description="At least 12 characters.">
        <Input type="password" revealable autoComplete="new-password" />
      </Field>
    </FieldStack>
  );
}
