import { Button, Link, Popover, Stack, Text } from "@handamade/psi-react";

export default function PopoverBasic() {
  return (
    <Popover aria-labelledby="hold-title" width={320} trigger={<Button variant="neutral">Why is this on hold?</Button>}>
      <Stack gap={8} align="start">
        <Text as="h2" size={16} weight="medium" id="hold-title">
          On hold
        </Text>
        <Text>The payee's bank details changed this week. We check them before we send money there.</Text>
        <Link href="#checks">How we check payees</Link>
      </Stack>
    </Popover>
  );
}
