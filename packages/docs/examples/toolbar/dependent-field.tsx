import { useState } from "react";
import { Button, Field, IconSearch, Input, Select, Stack, Text, Toolbar } from "@handamade/psi-react";

export default function ToolbarDependentField() {
  const [kind, setKind] = useState("");
  const [actorId, setActorId] = useState("");
  const [sent, setSent] = useState("nothing yet");
  // The one rule: it decides what is shown and what is sent.
  const hasId = kind === "user" || kind === "client";

  return (
    <Stack gap={16}>
      <Toolbar
        as="form"
        align="start"
        gap={12}
        aria-label="Audit entries"
        onSubmit={(event) => {
          event.preventDefault();
          const query = { kind, ...(hasId && { actorId: actorId.trim() }) };
          setSent(JSON.stringify(query));
        }}
      >
        <Field label="Done by">
          <Select value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="">Anyone</option>
            <option value="user">A user</option>
            <option value="client">An API client</option>
            <option value="system">The system</option>
          </Select>
        </Field>
        {hasId && (
          <Field label="ID">
            <Input value={actorId} onChange={(event) => setActorId(event.target.value)} />
          </Field>
        )}
        <Button type="submit" variant="accent">
          <IconSearch />
          Find
        </Button>
      </Toolbar>
      <Text tone="secondary">Sent: {sent}</Text>
    </Stack>
  );
}
