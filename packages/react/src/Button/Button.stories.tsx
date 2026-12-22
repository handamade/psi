import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./Button.js";
import { IconPlus } from "../icons/IconPlus.js";
import { IconClose } from "../icons/IconClose.js";
import { IconUser } from "../icons/IconUser.js";
import { IconButton } from "../IconButton/IconButton.js";

const meta: Meta<typeof Button> = {
  title: "Components/Button",
  component: Button,
  argTypes: {
    variant: {
      control: "select",
      options: [
        "accent",
        "accent-subtle",
        "neutral",
        "neutral-subtle",
        "ghost",
        "danger",
        "danger-subtle",
        "outline",
      ],
    },
    size: {
      control: "select",
      options: [24, 32, 40, 48],
    },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Accent: Story = {
  args: { variant: "accent", children: "Accent" },
};

export const AccentSubtle: Story = {
  args: { variant: "accent-subtle", children: "Accent Subtle" },
};

export const Neutral: Story = {
  args: { variant: "neutral", children: "Neutral" },
};

export const NeutralSubtle: Story = {
  args: { variant: "neutral-subtle", children: "Neutral Subtle" },
};

export const Ghost: Story = {
  args: { variant: "ghost", children: "Ghost" },
};

export const Danger: Story = {
  args: { variant: "danger", children: "Danger" },
};

export const DangerSubtle: Story = {
  args: { variant: "danger-subtle", children: "Danger Subtle" },
};

export const Outline: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--psi-space-12)" }}>
      <Button variant="outline" size={24}>Size 24</Button>
      <Button variant="outline" size={32}>Size 32</Button>
      <Button variant="outline" size={40}>Size 40</Button>
      <Button variant="outline" size={48}>Size 48</Button>
    </div>
  ),
};

export const Disabled: Story = {
  args: { variant: "accent", children: "Disabled", disabled: true },
};

export const AsLink: Story = {
  args: {
    variant: "accent",
    children: "As Link",
    href: "https://example.com",
    target: "_blank",
    rel: "noreferrer",
  },
};

export const DisabledLink: Story = {
  args: {
    variant: "accent",
    children: "Disabled Link",
    href: "https://example.com",
    disabled: true,
  },
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--psi-space-12)" }}>
      <Button variant="accent" size={24}>Size 24</Button>
      <Button variant="accent" size={32}>Size 32</Button>
      <Button variant="accent" size={40}>Size 40</Button>
      <Button variant="accent" size={48}>Size 48</Button>
    </div>
  ),
};

/** D55 optical inset: a leading icon sits one step closer to the edge than
 * text does (12 [icon] 8 [label] 16 at size 40). Compare against AllSizes,
 * whose text-only buttons must stay pixel-identical to pre-D54 output. Since
 * D97 the button sizes the icon (12/16/20/24), so none is passed here. */
export const IconLeading: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <Button variant="accent" size={24}><IconPlus />Add item</Button>
      <Button variant="accent" size={32}><IconPlus />Add item</Button>
      <Button variant="accent" size={40}><IconPlus />Add item</Button>
      <Button variant="accent" size={48}><IconPlus />Add item</Button>
    </div>
  ),
};

export const AllVariants: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-12)" }}>
      <Button variant="accent">Accent</Button>
      <Button variant="accent-subtle">Accent Subtle</Button>
      <Button variant="neutral">Neutral</Button>
      <Button variant="neutral-subtle">Neutral Subtle</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="danger">Danger</Button>
      <Button variant="danger-subtle">Danger Subtle</Button>
      <Button variant="outline">Outline</Button>
    </div>
  ),
};

/** D97: a direct icon child is sized by --psi-button-{n}-icon-size, half the
 * button's height (12, 16, 20, 24), whatever its own `size` prop. Every icon
 * here is passed at the default 20. The IconButton at the end does not bind
 * the ramp and keeps its 20. */
export const IconSizes: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <Button variant="neutral" size={24}><IconPlus />Add item</Button>
      <Button variant="neutral" size={32}><IconPlus />Add item</Button>
      <Button variant="neutral" size={40}><IconPlus />Add item</Button>
      <Button variant="neutral" size={48}><IconPlus />Add item</Button>
      <IconButton variant="neutral" size={32} aria-label="Close"><IconClose aria-hidden="true" /></IconButton>
    </div>
  ),
};

/** D98: a label wrapped in a `<span>` is capped by
 * --psi-button-label-max-width (off by default) and ends in an ellipsis. The
 * first button sets the token to 160px; the second is the same button with
 * no cap. The accessible name is the whole label either way. */
export const LabelMaxWidth: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 16 }}>
      <Button
        variant="ghost"
        size={32}
        style={{ ["--psi-button-label-max-width" as string]: "160px" }}
        data-testid="capped"
      >
        <IconUser aria-hidden="true" />
        <span>Alexandra Konstantinopoulou-Vasilakis</span>
      </Button>
      <Button variant="ghost" size={32} data-testid="uncapped">
        <IconUser aria-hidden="true" />
        <span>Alexandra Konstantinopoulou-Vasilakis</span>
      </Button>
    </div>
  ),
};

const everyVariant = ["accent", "accent-subtle", "neutral", "neutral-subtle", "ghost", "danger", "danger-subtle", "outline"] as const;

/** D179: `aria-disabled` (first row) looks exactly like `disabled` (second
 * row) and keeps its place in the tab order. */
export const AriaDisabled: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      {(["aria-disabled", "disabled"] as const).map((attribute) => (
        <div key={attribute} data-testid={attribute} style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {everyVariant.map((variant) => (
            <Button key={variant} variant={variant} {...{ [attribute]: true }}>{variant}</Button>
          ))}
        </div>
      ))}
      <div>
        <Button aria-disabled href="https://example.com">A link that is off</Button>
      </div>
    </div>
  ),
};
