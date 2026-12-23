import { IconButton, IconEdit, IconTrash, Stack } from "@handamade/psi-react";

export default function IconButtonBasic() {
  return (
    <Stack direction="row" gap={8}>
      <IconButton aria-label="Edit" variant="ghost">
        <IconEdit aria-hidden="true" />
      </IconButton>
      <IconButton aria-label="Delete" variant="danger">
        <IconTrash aria-hidden="true" />
      </IconButton>
    </Stack>
  );
}
