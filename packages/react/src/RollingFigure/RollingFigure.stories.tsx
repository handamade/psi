import { useLayoutEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Card } from "../Card/Card.js";
import { Grid } from "../Grid/Grid.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Stack } from "../Stack/Stack.js";
import { Text } from "../Text/Text.js";
import { RollingFigure } from "./RollingFigure.js";
import type { RollingFigureProps } from "./RollingFigure.js";

const meta: Meta<typeof RollingFigure> = {
  title: "Components/RollingFigure",
  component: RollingFigure,
  args: { value: 482000, format: { kind: "money", currency: "EUR" } },
  decorators: [(Story) => <PsiProvider formats={{ locale: "en-GB" }}><Story /></PsiProvider>],
};
export default meta;
type Story = StoryObj<typeof RollingFigure>;

const eur = { kind: "money", currency: "EUR" } as const;

const Total = ({ size = 24, ...props }: RollingFigureProps & { size?: 14 | 24 }) => (
  <Text size={size} weight="medium"><RollingFigure {...props} /></Text>
);

export const Default: Story = { render: (args) => <Total {...args} /> };

/** Each kind of number, a missing one, and one that is struck. */
export const Formats: Story = {
  render: () => (
    <Stack gap={12} align="start">
      <Total value={-123450} format={eur} />
      <Total value={123450} format={{ ...eur, signed: true }} />
      <Total value={18240} />
      <Total value={12.5} format={{ kind: "percent" }} />
      <Total value={5_250_000} format={{ kind: "count", notation: "short" }} />
      <Total value={null} format={eur} />
      <Text size={24} struck><RollingFigure value={99900} format={eur} /></Text>
    </Stack>
  ),
};

/** The currency, the marks and the digits are the language's. */
export const Languages: Story = {
  render: () => (
    <Grid minColumnWidth={200}>
      {["en-GB", "de", "fr", "hi", "ar-EG", "fa"].map((locale) => (
        <PsiProvider key={locale} formats={{ locale }}>
          <Total lang={locale} value={1234550} format={eur} />
        </PsiProvider>
      ))}
    </Grid>
  ),
};

/** A total that changes by what the reader chooses. */
export const Cart: Story = {
  tags: ["no-vr"],
  render: function Cart() {
    const [seats, setSeats] = useState(4);
    return (
      <Card>
        <Stack gap={12} align="start">
          <Text tone="secondary">{seats} seats</Text>
          <Total value={seats * 2400} format={eur} />
          <Stack direction="row" gap={8}>
            <Button onClick={() => setSeats((n) => Math.max(1, n - 1))}>Remove a seat</Button>
            <Button onClick={() => setSeats((n) => n + 1)}>Add a seat</Button>
          </Stack>
        </Stack>
      </Card>
    );
  },
};

/** For the browser spec: figures whose number a test sets, at the start, the end and
 * the middle of their line, in a right-to-left page, and beside text. */
export const ForTests: Story = {
  tags: ["no-vr"],
  render: function ForTests() {
    const [value, setValue] = useState<number | null>(95000);
    const [locale, setLocale] = useState("en-GB");
    const [many, setMany] = useState(0);
    const test = { value: setValue, locale: setLocale, many: setMany };
    Object.assign(window, { figureTest: test });
    return (
      <PsiProvider formats={{ locale }}>
        <Stack gap={16} style={{ inlineSize: 400 }}>
          <div data-testid="start"><Text as="span" size={24}><RollingFigure value={value} format={eur} data-testid="figure" /></Text><span data-testid="beside"> this month</span></div>
          <div data-testid="end" style={{ textAlign: "end" }}><Text as="span" size={24}><RollingFigure value={value} format={eur} /></Text></div>
          <div data-testid="middle" style={{ textAlign: "center" }}><Text as="span" size={24}><RollingFigure value={value} format={eur} /></Text></div>
          <div data-testid="rtl" dir="rtl"><Text as="span" size={24}><RollingFigure value={value} format={eur} /></Text></div>
          <div data-testid="plain"><Text as="span" size={24} className="psi-tabular">€950.00</Text></div>
        </Stack>
        <Grid minColumnWidth={104} gap={8} data-testid="many">
          {Array.from({ length: many }, (_, i) => <Total key={i} size={14} value={value === null ? null : value + i * 137} format={eur} />)}
        </Grid>
      </PsiProvider>
    );
  },
};

/** For the browser spec: figures among things that change with them. */
export const ForLayoutTests: Story = {
  tags: ["no-vr"],
  render: function ForLayoutTests() {
    const [now, setNow] = useState({ a: 95000, b: 105000, row: true, corrected: false });
    Object.assign(window, { figureTest: { now: (next: Partial<typeof now>) => setNow((was) => ({ ...was, ...next })) } });
    // A parent that corrects the number before the page is drawn.
    useLayoutEffect(() => {
      if (now.corrected) setNow((was) => ({ ...was, a: 98000, corrected: false }));
    }, [now.corrected]);
    const of = (value: number, id: string) => <Text as="span" size={24}><RollingFigure value={value} format={eur} data-testid={id} /></Text>;
    return (
      <Stack gap={16} style={{ inlineSize: 400 }}>
        <div>{of(now.a, "spent")} spent, {of(now.b, "left")} left</div>
        <div style={{ textAlign: "end" }}>
          {now.row && <div>Voucher</div>}
          <div>{of(now.b, "below")}</div>
        </div>
        <Stack direction="row" style={{ justifyContent: "flex-end" }}>{of(now.b, "flex")}</Stack>
        <div style={{ scale: 0.5, transformOrigin: "0 0" }}>{of(now.b, "small")}</div>
        <div style={{ zoom: 2 }}>{of(now.b, "zoom")}</div>
        <Text size={24} struck><RollingFigure value={now.b} format={eur} data-testid="struck" /></Text>
      </Stack>
    );
  },
};
