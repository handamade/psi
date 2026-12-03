import { useState } from "react";
import { FileTrigger, Stack, Text } from "@handamade/psi-react";

export default function FileTriggerBasic() {
  const [name, setName] = useState<string>();

  return (
    <Stack gap={8} align="start">
      <FileTrigger accept=".sqlite" onFileSelect={(file) => setName(file.name)}>
        Restore a backup
      </FileTrigger>
      {name ? <Text tone="secondary">Checking {name}</Text> : null}
    </Stack>
  );
}
