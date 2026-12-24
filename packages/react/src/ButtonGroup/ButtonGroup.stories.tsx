import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, type ButtonProps } from "../Button/Button.js";
import { CopyButton } from "../CopyButton/CopyButton.js";
import { FileTrigger } from "../FileTrigger/FileTrigger.js";
import { IconButton } from "../IconButton/IconButton.js";
import { IconChevronDown } from "../icons/IconChevronDown.js";
import { IconMinus } from "../icons/IconMinus.js";
import { IconPlus } from "../icons/IconPlus.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { Popover } from "../Popover/Popover.js";
import { Stack } from "../Stack/Stack.js";
import { Tooltip } from "../Tooltip/Tooltip.js";
import { ButtonGroup } from "./ButtonGroup.js";

const meta: Meta<typeof ButtonGroup> = {
  title: "Components/ButtonGroup",
  component: ButtonGroup,
};
export default meta;
type Story = StoryObj<typeof ButtonGroup>;

const VARIANTS: NonNullable<ButtonProps["variant"]>[] = [
  "accent", "accent-subtle", "neutral", "neutral-subtle", "ghost", "danger", "danger-subtle", "outline",
];

/** D206: one line between two buttons, in every variant. */
export const Variants: Story = {
  render: () => (
    <Stack align="start" gap={12}>
      {VARIANTS.map((variant) => (
        <ButtonGroup key={variant} aria-label={variant}>
          <Button variant={variant}>Copy</Button>
          <Button variant={variant}>Move</Button>
          <Button variant={variant}>Archive</Button>
        </ButtonGroup>
      ))}
    </Stack>
  ),
};

export const Sizes: Story = {
  render: () => (
    <Stack align="start" gap={12}>
      {([24, 32, 40, 48] as const).map((size) => (
        <ButtonGroup key={size} aria-label={`Size ${size}`}>
          <Button size={size}>Size {size}</Button>
          <Button size={size}>Copy</Button>
        </ButtonGroup>
      ))}
    </Stack>
  ),
};

function MoreWays() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Menu
      open={open}
      onClose={close}
      trigger={
        <IconButton variant="accent" aria-label="More ways to send" aria-expanded={open} onClick={() => setOpen(!open)}>
          <IconChevronDown size={16} aria-hidden="true" />
        </IconButton>
      }
    >
      <MenuItem onSelect={close}>Send a copy to me</MenuItem>
      <MenuItem onSelect={close}>Schedule</MenuItem>
    </Menu>
  );
}

/** A split button; a Tooltip, a Popover, a CopyButton and a FileTrigger among
 * the buttons; and the container's width. */
export const Parts: Story = {
  render: () => (
    <Stack align="start" gap={12}>
      <ButtonGroup aria-label="Send">
        <Button variant="accent">Send</Button>
        <MoreWays />
      </ButtonGroup>
      <ButtonGroup aria-label="Zoom">
        <Tooltip content="Zoom out"><IconButton aria-label="Zoom out"><IconMinus size={16} aria-hidden="true" /></IconButton></Tooltip>
        <Tooltip content="Zoom in"><IconButton aria-label="Zoom in"><IconPlus size={16} aria-hidden="true" /></IconButton></Tooltip>
      </ButtonGroup>
      <ButtonGroup aria-label="File">
        <CopyButton value="x" variant="outline" />
        <Popover aria-label="Name" trigger={<Button variant="outline">Rename</Button>}><Button>Save</Button><Button>Cancel</Button></Popover>
        <FileTrigger variant="outline" onFileSelect={() => {}}>Replace</FileTrigger>
      </ButtonGroup>
      <ButtonGroup aria-label="Mixed">
        <Button variant="ghost">Ghost</Button>
        <Tooltip content="Has an edge"><Button variant="outline">Outline</Button></Tooltip>
        <Button>Neutral</Button>
      </ButtonGroup>
      <div style={{ inlineSize: 360 }}>
        <ButtonGroup aria-label="Invoice" fill>
          <Button variant="accent">Send</Button>
          <Button variant="accent">Copy the link</Button>
          <MoreWays />
        </ButtonGroup>
      </div>
    </Stack>
  ),
};
