import { Button, Stack, Tag } from "@handamade/psi-react";

export default function StackRow() {
  return (
    <Stack direction="row" gap={8}>
      <Tag variant="success">Published</Tag>
      <Tag>Berlin</Tag>
      <Button variant="ghost" size={24}>
        Edit tags
      </Button>
    </Stack>
  );
}
