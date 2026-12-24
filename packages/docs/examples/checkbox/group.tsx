import { useState } from "react";
import { Checkbox, CheckboxGroup, Field } from "@handamade/psi-react";

export default function CheckboxGroupExample() {
  const [channels, setChannels] = useState(["email"]);
  return (
    <Field label="Notify me by" group>
      <CheckboxGroup name="channels" value={channels} onValueChange={setChannels}>
        <Checkbox value="email" description="To the address on your account.">
          Email
        </Checkbox>
        <Checkbox value="sms">Text message</Checkbox>
        <Checkbox value="push">Push notification</Checkbox>
      </CheckboxGroup>
    </Field>
  );
}
