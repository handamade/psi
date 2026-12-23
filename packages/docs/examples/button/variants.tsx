import { Button, Stack } from "@handamade/psi-react";

export default function ButtonVariants() {
  return (
    <Stack direction="row" gap={8}>
      <Button variant="accent">Save</Button>
      <Button variant="neutral">Cancel</Button>
      <Button variant="ghost">More</Button>
      <Button variant="danger">Delete</Button>
    </Stack>
  );
}
