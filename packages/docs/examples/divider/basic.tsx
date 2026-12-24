import { Divider, Stack, Text } from "@handamade/psi-react";

export default function DividerBasic() {
  return (
    <Stack>
      <Text>The invoice is due on 14 March.</Text>
      <Divider />
      <Stack direction="row" gap={12}>
        <Text>4 items</Text>
        <Divider orientation="vertical" decorative />
        <Text>1.2 kg</Text>
      </Stack>
    </Stack>
  );
}
