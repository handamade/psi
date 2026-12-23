import type { Meta, StoryObj } from "@storybook/react-vite";
import { PageHeading } from "./PageHeading.js";
import { Stack } from "../Stack/Stack.js";
import { Text } from "../Text/Text.js";
import { Button } from "../Button/Button.js";

/** D118 — the page's one h1, at 24/32 medium in the brand's display face,
 * margin 0. */
const meta: Meta<typeof PageHeading> = {
  title: "Components/PageHeading",
  component: PageHeading,
};

export default meta;
type Story = StoryObj<typeof PageHeading>;

export const Default: Story = {
  args: { children: "Sales" },
};

/** Over the page's own lines: a supporting line, a section headline in Text,
 * and body text. */
export const InAPage: Story = {
  render: () => (
    <Stack gap={16}>
      <PageHeading>Sales</PageHeading>
      <Text tone="secondary">Invoices from the last 30 days.</Text>
      <Text as="h2" size={18} weight="medium">Overdue</Text>
      <Text>Three invoices are past their due date.</Text>
    </Stack>
  ),
};

const actions = (
  <>
    <Button size={32} variant="neutral-subtle">Export</Button>
    <Button size={32} variant="accent">New invoice</Button>
  </>
);

/** The page's actions in one row with its heading (D182). */
export const WithActions: Story = {
  render: () => (
    <Stack gap={16}>
      <PageHeading actions={actions}>Invoices</PageHeading>
      <Text tone="secondary">Invoices from the last 30 days.</Text>
    </Stack>
  ),
};

/** Too narrow for one row: the actions go under the heading, at the start. */
export const WithActionsNarrow: Story = {
  render: () => (
    <div style={{ inlineSize: 288 }}>
      <Stack gap={16}>
        <PageHeading actions={actions}>Invoices for November</PageHeading>
        <Text tone="secondary">Invoices from the last 30 days.</Text>
      </Stack>
    </div>
  ),
};
