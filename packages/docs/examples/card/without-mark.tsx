import { useState } from "react";
import { Card, CardAction, Grid, IconButton, IconClose, Stack, Text } from "@handamade/psi-react";

const pairs = ["EUR/USD", "USD/JPY", "EUR/GBP"];

/** The corner belongs to a button, so the chosen card has a thicker edge instead of a check mark. */
export default function CardWithoutMark() {
  const [shown, setShown] = useState(pairs);
  const [pair, setPair] = useState("EUR/USD");
  return (
    <Grid minColumnWidth={200} role="group" aria-label="Pair">
      {shown.map((p) => (
        <Card key={p} selected={p === pair} selectedMark={false}>
          <Stack direction="row" gap={8}>
            <Text weight="medium" style={{ flex: 1 }}>
              <CardAction onClick={() => setPair(p)}>{p}</CardAction>
            </Text>
            <IconButton size={24} variant="ghost" aria-label={`Remove ${p}`} onClick={() => setShown(shown.filter((x) => x !== p))}>
              <IconClose />
            </IconButton>
          </Stack>
        </Card>
      ))}
    </Grid>
  );
}
