import { Button, PageHeading, Stack, Text } from "@handamade/psi-react";

/** The description follows the heading, so the page's name stays "Invoices". */
export default function PageHeadingWithDescription() {
  return (
    <section aria-label="Example page with a description">
      <Stack gap={4}>
        <PageHeading actions={<Button variant="accent">New invoice</Button>}>Invoices</PageHeading>
        <Text tone="secondary">Everything you have billed, newest first.</Text>
      </Stack>
    </section>
  );
}
