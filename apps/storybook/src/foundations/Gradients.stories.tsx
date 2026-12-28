import { Button, Grid, Link, PageHeading, Stack, Text } from "@handamade/psi-react";
import type { Meta, StoryObj } from "@storybook/react-vite";

/** D234 — a class each: the theme's own colours, and the text that is measured
 * at every point of them. Padding and corners are the author's. */
const meta: Meta = { title: "Foundations/Gradients", parameters: { layout: "fullscreen" } };
export default meta;

type Story = StoryObj;

/** `.psi-gradient-hero`, for the header of a landing page: it ends in the page. */
export const Hero: Story = {
  render: () => (
    <header className="psi-gradient-hero psi-p-48">
      <Stack gap={16} style={{ maxInlineSize: 560 }}>
        <PageHeading>Every booking, on one page</PageHeading>
        <Text size={18} tone="secondary">Plans, prices and changes for the whole team. Nothing to install.</Text>
        <Stack direction="row" gap={8}>
          <Button variant="accent">Start free</Button>
          <Button variant="outline">See the prices</Button>
        </Stack>
      </Stack>
    </header>
  ),
};

/** `.psi-gradient-promo`, the one loud surface of a page. The main button on it
 * is neutral: an accent one would disappear. Text, links and the outline and
 * ghost buttons take its text colour by themselves. */
export const Promo: Story = {
  render: () => (
    <div className="psi-p-24">
      <Stack gap={16} className="psi-gradient-promo psi-p-32" style={{ borderRadius: "var(--psi-radius-16)" }}>
        <Text as="h2" size={24} weight="medium">Two months free on a yearly plan</Text>
        <Text size={16} tone="secondary">Switch before the end of March. <Link href="#terms">Read the terms</Link></Text>
        <Stack direction="row" gap={8}>
          <Button variant="neutral">Switch to yearly</Button>
          <Button variant="outline">Compare plans</Button>
          <Button variant="ghost">Not now</Button>
        </Stack>
      </Stack>
    </div>
  ),
};

/** `.psi-gradient-feature`, quiet enough to repeat. */
export const Feature: Story = {
  render: () => (
    <div className="psi-p-24">
      <Grid minColumnWidth={240} gap={16}>
        {[
          ["Shared calendar", "Everyone sees the same week."],
          ["Changes in one place", "Who moved what, and when."],
          ["Works offline", "It catches up when you are back."],
        ].map(([title, text]) => (
          <Stack key={title} gap={8} className="psi-gradient-feature psi-p-24" style={{ borderRadius: "var(--psi-radius-12)" }}>
            <Text as="h2" size={18} weight="medium">{title}</Text>
            <Text tone="secondary">{text}</Text>
            <Text><Link href="#more">More about it</Link></Text>
          </Stack>
        ))}
      </Grid>
    </div>
  ),
};
