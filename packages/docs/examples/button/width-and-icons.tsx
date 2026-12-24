import { Button, IconChevronRight, IconPlus, Stack } from "@handamade/psi-react";

export default function ButtonIconsAndWidth() {
  return (
    <div style={{ maxInlineSize: 280 }}>
      <Stack gap={8}>
        <Button variant="accent" fill iconEnd={<IconChevronRight />}>
          Continue
        </Button>
        <Button fill iconStart={<IconPlus />}>
          Add another person
        </Button>
      </Stack>
    </div>
  );
}
