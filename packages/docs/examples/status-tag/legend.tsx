import { Stack, StatusGlyph, Text } from "@handamade/psi-react";

export default function StatusGlyphLegend() {
  return (
    <Stack direction="row" gap={16}>
      <Stack direction="row" gap={4}>
        <StatusGlyph status="success" /> <Text as="span">Online</Text>
      </Stack>
      <Stack direction="row" gap={4}>
        <StatusGlyph status="danger" /> <Text as="span">Offline</Text>
      </Stack>
    </Stack>
  );
}
