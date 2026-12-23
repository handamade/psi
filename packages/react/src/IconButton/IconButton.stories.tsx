import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconButton } from "./IconButton.js";
import { IconSettings } from "../icons/IconSettings.js";

const StarIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M8 0l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z" />
  </svg>
);

const meta: Meta<typeof IconButton> = {
  title: "Components/IconButton",
  component: IconButton,
  argTypes: {
    variant: {
      control: "select",
      options: ["accent", "neutral", "ghost", "danger"],
    },
    size: {
      control: "select",
      options: [24, 32, 40, 48],
    },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof IconButton>;

export const Accent: Story = {
  args: { variant: "accent", "aria-label": "Favorite", children: <StarIcon /> },
};

export const Neutral: Story = {
  args: { variant: "neutral", "aria-label": "Favorite", children: <StarIcon /> },
};

export const Ghost: Story = {
  args: { variant: "ghost", "aria-label": "Favorite", children: <StarIcon /> },
};

export const Danger: Story = {
  args: { variant: "danger", "aria-label": "Delete", children: <StarIcon /> },
};

export const Disabled: Story = {
  args: {
    variant: "accent",
    "aria-label": "Favorite",
    disabled: true,
    children: <StarIcon />,
  },
};

export const AsLink: Story = {
  args: {
    variant: "accent",
    "aria-label": "Open in new tab",
    href: "https://example.com",
    target: "_blank",
    rel: "noreferrer",
    children: <StarIcon />,
  },
};

export const DisabledLink: Story = {
  args: {
    variant: "accent",
    "aria-label": "Open in new tab",
    href: "https://example.com",
    disabled: true,
    children: <StarIcon />,
  },
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--psi-space-12)" }}>
      <IconButton variant="accent" size={24} aria-label="Size 24">
        <StarIcon />
      </IconButton>
      <IconButton variant="accent" size={32} aria-label="Size 32">
        <StarIcon />
      </IconButton>
      <IconButton variant="accent" size={40} aria-label="Size 40">
        <StarIcon />
      </IconButton>
      <IconButton variant="accent" size={48} aria-label="Size 48">
        <StarIcon />
      </IconButton>
    </div>
  ),
};

export const AllVariants: Story = {
  render: () => (
    <div style={{ display: "flex", gap: "var(--psi-space-12)" }}>
      <IconButton variant="accent" aria-label="Accent">
        <StarIcon />
      </IconButton>
      <IconButton variant="neutral" aria-label="Neutral">
        <StarIcon />
      </IconButton>
      <IconButton variant="ghost" aria-label="Ghost">
        <StarIcon />
      </IconButton>
      <IconButton variant="danger" aria-label="Danger">
        <StarIcon />
      </IconButton>
    </div>
  ),
};

export const VariantSizeMatrix: Story = {
  render: () => {
    const variants = ["accent", "neutral", "ghost", "danger"] as const;
    const sizes = [24, 32, 40, 48] as const;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)" }}>
        {variants.map((variant) => (
          <div key={variant} style={{ display: "flex", alignItems: "center", gap: "var(--psi-space-12)" }}>
            <span style={{ width: 60, font: "var(--psi-text-12-16-regular)", color: "var(--psi-fg-secondary)" }}>
              {variant}
            </span>
            {sizes.map((size) => (
              <IconButton
                key={size}
                variant={variant}
                size={size}
                aria-label={`${variant} ${size}`}
              >
                <StarIcon />
              </IconButton>
            ))}
          </div>
        ))}
      </div>
    );
  },
};

/** D179: `aria-disabled` (first row) looks exactly like `disabled` (second
 * row) and keeps its place in the tab order. */
export const AriaDisabled: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      {(["aria-disabled", "disabled"] as const).map((attribute) => (
        <div key={attribute} data-testid={attribute} style={{ display: "flex", gap: 12 }}>
          {(["accent", "neutral", "ghost", "danger"] as const).map((variant) => (
            <IconButton key={variant} variant={variant} aria-label={`${variant} ${attribute}`} {...{ [attribute]: true }}>
              <StarIcon />
            </IconButton>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** D184: `busy` (second row) swaps the icon for a loader of the same size. */
export const Busy: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      {[false, true].map((busy) => (
        <div key={String(busy)} data-testid={busy ? "busy" : "rest"} style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {(["accent", "neutral", "ghost", "danger"] as const).map((variant) => (
            <IconButton key={variant} variant={variant} busy={busy} aria-label={`Refresh, ${variant}`}><IconSettings /></IconButton>
          ))}
          {([24, 32, 40, 48] as const).map((size) => (
            <IconButton key={size} size={size} busy={busy} aria-label={`Refresh, ${size}`}><IconSettings size={size / 2} /></IconButton>
          ))}
        </div>
      ))}
    </div>
  ),
};
