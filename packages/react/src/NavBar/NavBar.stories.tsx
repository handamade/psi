import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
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
