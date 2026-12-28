import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Card } from "../Card/Card.js";
import { Input } from "../Input/Input.js";
import { Panel } from "../Panel/Panel.js";
import { Stack } from "../Stack/Stack.js";
import { Tag } from "../Tag/Tag.js";
import { Text } from "../Text/Text.js";
import { Grid } from "./Grid.js";
import { useGridKeys } from "./useGridKeys.js";

const meta: Meta<typeof Grid> = {
  title: "Components/Grid",
  component: Grid,
  argTypes: {
    gap: { control: "select", options: [4, 8, 12, 16, 24, 32] },
    minColumnWidth: { control: "number" },
    stretch: { control: "boolean" },
  },
};
export default meta;
type Story = StoryObj<typeof Grid>;

const releases = [
  ["Spring release", "New themes, a faster table and two fixes."],
  ["Summer release", "Charts."],
  ["Autumn release", "A menu that picks a value, whole lists on paper, and tiles that share a width."],
  ["Winter release", "Fixes."],
  ["Next", "Not planned yet."],
];

const cards = releases.map(([name, text]) => (
  <Card key={name}>
    <Stack gap={8}>
      <Text as="h3" size={16} weight="medium">{name}</Text>
      <Text tone="secondary">{text}</Text>
    </Stack>
  </Card>
));

/** D193: as many equal columns as fit, and one height to a row. */
export const Cards: Story = { args: { children: cards } };

/** In 200px, less than one column: it has one, as wide as the box. */
export const Narrow: Story = {
  args: { children: cards.slice(0, 2) },
  decorators: [(Story) => <div style={{ inlineSize: 200 }}><Story /></div>],
};

/** Two items in room for three. Without `stretch` the end stays empty. */
export const Stretch: Story = {
  render: () => (
    <Stack gap={24}>
      <Grid>{cards.slice(0, 2)}</Grid>
      <Grid stretch>{cards.slice(0, 2)}</Grid>
    </Stack>
  ),
};

/** A list, because the order is content. The dashed steps are not built. */
export const List: Story = {
  render: () => (
    <Grid as="ol" minColumnWidth={196} gap={12} aria-label="Steps of the journey">
      <li><Card><Stack gap={8} align="start"><Text weight="medium">Choose a seat</Text><Text tone="secondary">The map shows what is free, by row and by price.</Text></Stack></Card></li>
      <li><Card><Text weight="medium">Pay</Text></Card></li>
      <li><Card edge="dashed"><Stack gap={8} align="start"><Text weight="medium">Check in</Text><Tag subtle>Planned</Tag></Stack></Card></li>
      <li><Panel padding={16}><Text weight="medium">Board</Text></Panel></li>
    </Grid>
  ),
};

const PAIRS = ["EUR/USD", "GBP/USD", "USD/JPY", "USD/CHF", "AUD/USD", "USD/CAD", "NZD/USD", "EUR/GBP"];

function Tiles() {
  const [pairs, setPairs] = useState(PAIRS);
  return (
    <Stack gap={16}>
      <Input aria-label="Before" />
      <Grid minColumnWidth={200} gap={12} {...useGridKeys({ tile: "[data-tile]" })} role="group" aria-label="Prices">
        {pairs.map((pair) => (
          <Card key={pair} data-tile="">
            <Stack gap={8}>
              <Text weight="medium">{pair}</Text>
              <Input size={32} aria-label={`Amount in ${pair}`} defaultValue="1,000,000" />
              <Stack direction="row" gap={8}>
                <Button size={32} aria-label={`Sell ${pair}`}>1.0842</Button>
                <Button size={32} aria-label={`Buy ${pair}`}>1.0844</Button>
              </Stack>
            </Stack>
          </Card>
        ))}
      </Grid>
      <Button onClick={() => setTimeout(() => setPairs((p) => p.filter((x) => x !== "GBP/USD")), 300)}>Take GBP/USD away</Button>
    </Stack>
  );
}

/** D220: one Tab stop for every price, and the arrow keys between them. Each amount
 * keeps its own, and from it Tab goes to a price of the same tile (D239). */
export const Keys: Story = { tags: ["no-vr"], render: () => <Tiles /> };
