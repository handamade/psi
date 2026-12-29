import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { NavBar } from "./NavBar.js";

const meta: Meta<typeof NavBar> = {
  title: "Components/NavBar",
  component: NavBar,
  decorators: [
    (Story) => (
      <div style={{ height: "200vh" }}>
        <Story />
        <div style={{ padding: "var(--psi-space-24)" }}>
          <p>Scroll down — the bar stays pinned to the top of the viewport.</p>
          {Array.from({ length: 20 }, (_, i) => (
            <p key={i}>Placeholder content block {i + 1}.</p>
          ))}
        </div>
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof NavBar>;

export const Default: Story = {
  args: {
    brand: <a href="/">DK</a>,
    actions: <Button variant="outline">Theme</Button>,
    children: (
      <>
        <a href="#work">Work</a>
        <a href="#about">About</a>
        <a href="#contact">Contact</a>
      </>
    ),
  },
};

/** D88 — no links, no empty `<nav>`: the actions keep the trailing edge. */
export const NoLinks: Story = {
  args: {
    brand: <a href="/">DK</a>,
    actions: <Button variant="outline">Theme</Button>,
  },
};

/** D88 — a full-width row (an application header) with a labelled `<nav>`. */
export const Fluid: Story = {
  args: {
    ...Default.args,
    fluid: true,
    navLabel: "Primary",
  },
};

/** D213 — `linksAlign="center"`: the links on the bar's axis, beside a brand and
 * actions of any width. In the last bar the brand needs the room, so they give way. */
export const LinksCentred: Story = {
  args: { ...Default.args, linksAlign: "center" },
  render: (args) => (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--psi-space-16)" }}>
      <NavBar {...args} />
      <NavBar {...args} brand={<a href="/">A brand with a name of some length</a>} />
      <NavBar {...args} actions={undefined} />
      <div style={{ maxInlineSize: 640 }}>
        <NavBar {...args} brand={<a href="/">A brand with a name of some length</a>} />
      </div>
    </div>
  ),
};

/** D213 — `surface="scrolled"`: no background, blur or line until the page has
 * scrolled under the bar. */
export const SurfaceOnScroll: Story = {
  args: { ...Default.args, surface: "scrolled" },
};

/** D225 — the link marked `aria-current` is the section the reader is in: the
 * text's full colour and a line under it. */
export const CurrentSection: Story = {
  args: {
    ...Default.args,
    navLabel: "Main",
    children: (
      <>
        <a href="#work" aria-current="page">Work</a>
        <a href="#about">About</a>
        <a href="#contact">Contact</a>
      </>
    ),
  },
};

const sections = [
  { href: "#work", label: "Work" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

/** D230 — as with a router in the page: the bar stays and `aria-current` moves, and
 * the line travels to the new link. */
export const ChangingSection: Story = {
  tags: ["no-vr"],
  render: function ChangingSectionStory() {
    const [current, setCurrent] = useState("#work");
    const links = [...sections, { href: "#contact-the-office", label: "Contact the office" }];
    return (
      <NavBar brand={<a href="/">DK</a>} navLabel="Main" actions={<Button variant="outline">Theme</Button>}>
        {links.map(({ href, label }) => (
          <a
            key={href}
            href={href}
            aria-current={href === current ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              setCurrent(href);
            }}
          >
            {label}
          </a>
        ))}
      </NavBar>
    );
  },
};

/** D225 — `hideLinksBelow={960}`: in a narrower window the links are out of the
 * bar, and a `Menu` in the actions holds them. The app's own media query, at the
 * same width, takes the menu's button out of a wider one. */
export const LinksInAMenu: Story = {
  tags: ["no-vr"],
  render: function LinksInAMenuStory() {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    return (
      <>
        <style>{"@media (width >= 960px) { .sections-button { display: none; } }"}</style>
        <NavBar
          brand={<a href="/">DK</a>}
          navLabel="Main"
          hideLinksBelow={960}
          actions={
            <>
              <Menu
                open={open}
                onClose={close}
                trigger={
                  <Button className="sections-button" variant="neutral" aria-expanded={open} onClick={() => setOpen(!open)}>
                    Sections
                  </Button>
                }
              >
                {sections.map(({ href, label }, i) => (
                  <MenuItem key={href}>
                    <a href={href} aria-current={i === 0 ? "page" : undefined}>{label}</a>
                  </MenuItem>
                ))}
              </Menu>
              <Button variant="outline">Theme</Button>
            </>
          }
        >
          {sections.map(({ href, label }, i) => (
            <a key={href} href={href} aria-current={i === 0 ? "page" : undefined}>{label}</a>
          ))}
        </NavBar>
      </>
    );
  },
};

/** D225 — the two widths, and with the links centred. */
export const LinksHidden: Story = {
  tags: ["no-vr"],
  args: { ...CurrentSection.args },
  render: (args) => (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--psi-space-16)" }}>
      <NavBar {...args} hideLinksBelow={560} />
      <NavBar {...args} hideLinksBelow={960} />
      <NavBar {...args} hideLinksBelow={960} linksAlign="center" />
    </div>
  ),
};
