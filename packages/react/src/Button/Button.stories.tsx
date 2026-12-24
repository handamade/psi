import React, { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./Button.js";
import { Count } from "../Count/Count.js";
import { IconPlus } from "../icons/IconPlus.js";
import { IconClose } from "../icons/IconClose.js";
import { IconChevronDown } from "../icons/IconChevronDown.js";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import { IconUser } from "../icons/IconUser.js";
import { IconButton } from "../IconButton/IconButton.js";
import { InlineAlert } from "../InlineAlert/InlineAlert.js";
import { Toast } from "../Toast/Toast.js";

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

/** D184: `busy` (second row) shows a loader in place of the label. The button
 * keeps its width and its colours, and a press does nothing. */
export const Busy: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, justifyContent: "start" }}>
      {[false, true].map((busy) => (
        <div key={String(busy)} data-testid={busy ? "busy" : "rest"} style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {everyVariant.map((variant) => (
            <Button key={variant} variant={variant} busy={busy}>{variant}</Button>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** D184: the loader takes the place of a leading icon, of a trailing one when
 * none leads, or of the label when there is only text. Each pair is
 * equally wide. The last row has no `size`, so it follows the density. */
export const BusyShapes: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12, justifyContent: "start" }}>
      {([24, 32, 40, 48, undefined] as const).map((size) => (
        <div key={String(size)} data-psi-density={size ? undefined : "compact"} style={{ display: "flex", gap: 24, alignItems: "center" }}>
          {[
            ["text", "Save"],
            ["leading", <React.Fragment key="l"><IconPlus />Add item</React.Fragment>],
            ["trailing", <React.Fragment key="t"><span>Next</span><IconChevronRight /></React.Fragment>],
            ["both", <React.Fragment key="b"><IconUser /><span>Account</span><IconChevronDown /></React.Fragment>],
            ["span", <span key="s">Save all</span>],
            ["middle", <React.Fragment key="m"><span>Filters</span><IconChevronDown /><Count value={3} /></React.Fragment>],
          ].map(([shape, label]) => (
            <div key={shape as string} data-testid={`${shape}-${size ?? "compact"}`} style={{ display: "grid", gap: 4, justifyItems: "start" }}>
              <Button size={size}>{label}</Button>
              <Button size={size} busy>{label}</Button>
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** D184: a message lines its action up by the label (D176), so the action must
 * not move when it turns busy. */
export const BusyInMessages: Story = {
  tags: ["no-vr"],
  render: () => (
    <div style={{ display: "grid", gap: 12, inlineSize: 400 }}>
      {[false, true].flatMap((busy) => {
        const action = <Button variant="ghost" busy={busy}>Retry</Button>;
        return [
          <InlineAlert key={`a${busy}`} variant="danger" action={action}>Your card was declined.</InlineAlert>,
          <Toast key={`t${busy}`} variant="danger" action={action}>Your card was declined.</Toast>,
        ];
      })}
    </div>
  ),
};

/** D184: a form whose submit takes a second. Press twice, press Enter in the
 * field, or keep the focus on the button: it submits once. */
export const BusyNamedByIcon: Story = {
  tags: ["no-vr"],
  render: () => (
    <div style={{ display: "flex", gap: 12 }}>
      {[false, true].map((busy) => (
        <React.Fragment key={String(busy)}>
          <Button busy={busy}><svg role="img" viewBox="0 0 24 24"><title>PDF</title></svg> invoice</Button>
          <Button busy={busy}><span>Docs</span><svg role="img" viewBox="0 0 24 24"><title>new tab</title></svg></Button>
        </React.Fragment>
      ))}
    </div>
  ),
};
export const BusyOnPress: Story = {
  tags: ["no-vr"],
  render: function BusyOnPress() {
    const [busy, setBusy] = useState(false);
    const [linkBusy, setLinkBusy] = useState(false);
    const [sent, setSent] = useState(0);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setSent((n) => n + 1);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setBusy(false), 1000);
        }}
        style={{ display: "flex", gap: 12, alignItems: "center" }}
      >
        <input className="psi-control" aria-label="Amount" defaultValue="5" />
        <Button type="submit" variant="accent" busy={busy}>Send</Button>
        <Button href="#report" busy={linkBusy} onClick={() => setLinkBusy(true)}>Open report</Button>
        <output>{sent}</output>
      </form>
    );
  },
};

/** D206: an icon by its side, and a button as wide as its container, where a
 * long label ends in an ellipsis. */
export const FillAndIcons: Story = {
  render: () => (
    <div style={{ inlineSize: 240, display: "grid", gap: "var(--psi-space-12)" }}>
      <Button fill variant="accent" iconEnd={<IconChevronRight />}>Continue</Button>
      <Button fill iconStart={<IconPlus />}>Add another person to this account</Button>
      <Button fill href="#next" variant="outline">Read the whole agreement before you sign</Button>
      <div><Button iconStart={<IconPlus />} iconEnd={<IconChevronDown />}>Add</Button></div>
    </div>
  ),
};
