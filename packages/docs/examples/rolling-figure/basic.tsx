import { useState } from "react";
import { Button, RollingFigure, Stack, Text } from "@handamade/psi-react";

/** A total that follows what the reader chooses. Amounts are cents. */
export default function RollingFigureBasic() {
  const [seats, setSeats] = useState(38);
  return (
    <Stack gap={12} align="start">
      <Text tone="secondary">{seats} seats, a month</Text>
      <Text size={24} weight="medium">
        <RollingFigure value={seats * 2400} format={{ kind: "money", currency: "EUR" }} />
      </Text>
      <Stack direction="row" gap={8}>
        <Button onClick={() => setSeats((n) => Math.max(1, n - 5))}>Remove 5 seats</Button>
        <Button onClick={() => setSeats((n) => n + 5)}>Add 5 seats</Button>
      </Stack>
    </Stack>
  );
}
