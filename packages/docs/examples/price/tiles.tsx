import { useState } from "react";
import { Button, Card, Grid, Price, Stack, Text } from "@handamade/psi-react";

const start = [
  { pair: "EUR/USD", base: "EUR", decimals: 5, bid: 108512, ask: 108523 },
  { pair: "USD/JPY", base: "USD", decimals: 3, bid: 154327, ask: 154339 },
  { pair: "EUR/GBP", base: "EUR", decimals: 5, bid: 84610, ask: 84622 },
];
type Quote = (typeof start)[number] & { move?: "up" | "down" };

/** A whole number of the smallest step, as an exact decimal. */
const priceOf = (steps: number, decimals: number) => {
  const digits = String(steps).padStart(decimals + 1, "0");
  return `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
};

export default function PriceTiles() {
  const [quotes, setQuotes] = useState<Quote[]>(start);
  // Stands in for a price feed.
  const move = () =>
    setQuotes((all) =>
      all.map((q) => {
        const by = Math.ceil(Math.random() * 20) * (Math.random() < 0.5 ? -1 : 1);
        return { ...q, bid: q.bid + by, ask: q.ask + by, move: by < 0 ? "down" : "up" };
      }),
    );
  return (
    <Stack gap={16} align="start">
      <Grid minColumnWidth={280} style={{ inlineSize: "100%" }}>
        {quotes.map((q) => (
          <Card key={q.pair}>
            <Text as="h3" size={14} weight="medium">
              {q.pair}
            </Text>
            <Grid minColumnWidth={104} gap={8}>
              {(["sell", "buy"] as const).map((side) => {
                const label = `${side === "sell" ? "Sell" : "Buy"} ${q.base}`;
                const id = `${side}-${q.pair}`;
                return (
                  <Button key={side} fill variant={side} caption={label} aria-label={label} aria-describedby={id}>
                    <Price
                      id={id}
                      value={priceOf(side === "sell" ? q.bid : q.ask, q.decimals)}
                      decimals={q.decimals}
                      move={q.move ?? null}
                    />
                  </Button>
                );
              })}
            </Grid>
          </Card>
        ))}
      </Grid>
      <Button size={32} variant="neutral-subtle" onClick={move}>
        Move the prices
      </Button>
    </Stack>
  );
}
