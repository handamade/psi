import { Stack, Tag } from "@handamade/psi-react";

export default function TagStruck() {
  return (
    <Stack direction="row" gap={8}>
      <Tag variant="success">Paid</Tag>
      <Tag variant="warning" subtle struck>
        Overdue
      </Tag>
    </Stack>
  );
}
