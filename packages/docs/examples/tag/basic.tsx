import { useState } from "react";
import { Stack, Tag } from "@handamade/psi-react";

export default function TagBasic() {
  const [showDraft, setShowDraft] = useState(true);
  return (
    <Stack direction="row" gap={8}>
      <Tag variant="success">Active</Tag>
      <Tag variant="warning" subtle>
        Pending
      </Tag>
      {showDraft && (
        <Tag onDismiss={() => setShowDraft(false)}>Draft</Tag>
      )}
    </Stack>
  );
}
