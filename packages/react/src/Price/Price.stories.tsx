import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Card } from "../Card/Card.js";
import { Grid } from "../Grid/Grid.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Stack } from "../Stack/Stack.js";
import { Text } from "../Text/Text.js";
import { Price } from "./Price.js";
import type { PriceProps } from "./Price.js";

const meta: Meta<typeof Price> = {
  title: "Components/Price",
  component: Price,
  args: { value: "1.08512", decimals: 5 },
  argTypes: {
    size: { control: "select", options: [undefined, 18, 24, 30] },
    move: { control: "select", options: [undefined, null, "up", "down"] },
  },
  decorators: [(Story) => <PsiProvider formats={{ locale: "en-GB" }}><Story /></PsiProvider>],
};
export default meta;
type Story = StoryObj<typeof Price>;

export const Default: Story = {};

/** The three sizes, and pairs with five, four, three and two decimals. */
export const SizesAndDecimals: Story = {
  render: () => (
    <Stack gap={16} align="start">
      {([18, 24, 30] as const).map((size) => (
        <Stack key={size} direction="row" gap={24}>
          <Price size={size} value="1.08512" decimals={5} />
          <Price size={size} value="1.0851" decimals={4} />
          <Price size={size} value="154.327" decimals={3} />
          <Price size={size} value="154.32" decimals={2} />
          <Price size={size} value="4520.5" decimals={1} />
        </Stack>
      ))}
    </Stack>
  ),
};

/** The last move, no move yet, out of date, missing, and not a number. */
export const States: Story = {
  render: () => (
    <Stack gap={12} align="start">
      <Price value="1.08512" decimals={5} move="up" />
      <Price value="1.08512" decimals={5} move="down" />
      <Price value="1.08512" decimals={5} move={null} />
      <Price value="1.08512" decimals={5} move="up" stale />
      <Price value={null} decimals={5} move={null} />
      <Price value="n/a" decimals={5} move={null} />
    </Stack>
  ),
};

const quotes = [
  { pair: "EUR/USD", base: "EUR", decimals: 5, bid: "1.08512", ask: "1.08523", move: "up" },
  { pair: "USD/JPY", base: "USD", decimals: 3, bid: "154.327", ask: "154.339", move: "down" },
  { pair: "EUR/GBP", base: "EUR", decimals: 5, bid: "0.84610", ask: "0.84622", move: null },
  { pair: "GBP/USD", base: "GBP", decimals: 5, bid: "1.28244", ask: "1.28259", stale: true },
  { pair: "USD/CHF", base: "USD", decimals: 5, bid: null, ask: null },
  { pair: "EUR/JPY", base: "EUR", decimals: 3, bid: "167.480", ask: "167.501", move: "up" },
] as const;

const Wall = ({ pipColor }: Pick<PriceProps, "pipColor">) => (
  <div style={{ inlineSize: 880, maxInlineSize: "100%" }}>
    <Grid minColumnWidth={260} role="group" aria-label="Prices">
      {quotes.map((q) => {
        const move = "move" in q ? q.move : null;
        const off = q.bid === null;
        return (
          <Card key={q.pair} edge={off ? "dashed" : "solid"}>
            <Text as="h3" size={14} weight="medium">{q.pair}</Text>
            <Grid minColumnWidth={104} gap={8}>
              <Button fill variant="sell" caption={`Sell ${q.base}`} disabled={off}>
                <Price value={q.bid} decimals={q.decimals} move={move} stale={"stale" in q} pipColor={pipColor} />
              </Button>
              <Button fill variant="buy" caption={`Buy ${q.base}`} disabled={off}>
                <Price value={q.ask} decimals={q.decimals} move={move} stale={"stale" in q} pipColor={pipColor} />
              </Button>
            </Grid>
          </Card>
        );
      })}
    </Grid>
  </div>
);

/** A small wall of price tiles. The words Sell and Buy say which side is which. */
export const Tiles: Story = { render: () => <Wall /> };

/** The large digits in the label's colour, as the small ones. */
export const TilesInOneColour: Story = { render: () => <Wall pipColor="price" /> };

/** The same wall under `data-psi-density="compact"`. */
export const TilesCompact: Story = {
  render: () => <div data-psi-density="compact"><Wall /></div>,
};

/** A price beside text, in a right-to-left page, and one whose value a test changes. */
export const InPlace: Story = {
  tags: ["no-vr"],
  render: () => (
    <Stack gap={12} align="start">
      <div data-testid="rtl" dir="rtl"><Price value="1.08512" decimals={5} move="up" /></div>
      <div data-testid="struck"><Text struck>Order at <Price value="1.08512" decimals={5} size={18} /></Text></div>
      <div data-testid="widths">
        {["1.11111", "1.08888", "1.70474"].map((value) => <div key={value}><Price value={value} decimals={5} /></div>)}
      </div>
      <div data-testid="moves">
        {([null, "up", "down"] as const).map((move) => <div key={String(move)}><Price value="1.08512" decimals={5} move={move} /></div>)}
      </div>
    </Stack>
  ),
};
