import { Stack, Text } from "@handamade/psi-react";

export default function TextStruck() {
  return (
    <Stack gap={8}>
      <Text struck>The review is on Monday.</Text>
      <Text>The review moved to Tuesday.</Text>
    </Stack>
  );
}
