import type { Meta, StoryObj } from "@storybook/react-vite";
import { Breadcrumb } from "./Breadcrumb.js";
import { BreadcrumbItem } from "./BreadcrumbItem.js";
import { Button } from "../Button/Button.js";
import { IconBlocks } from "../icons/IconBlocks.js";
import { IconSettings } from "../icons/IconSettings.js";
import { IconUser } from "../icons/IconUser.js";

const meta: Meta<typeof Breadcrumb> = { title: "Components/Breadcrumb", component: Breadcrumb };
export default meta;
type Story = StoryObj<typeof Breadcrumb>;

const Path = ({ label, last = "Card 4021" }: { label?: string; last?: string }) => (
  <Breadcrumb aria-label={label}>
    <BreadcrumbItem href="#home">Home</BreadcrumbItem>
    <BreadcrumbItem><a href="#cards">Cards</a></BreadcrumbItem>
    <BreadcrumbItem>Germany</BreadcrumbItem>
    <BreadcrumbItem href="#berlin">Berlin office</BreadcrumbItem>
    <BreadcrumbItem href="#blocked">Blocked</BreadcrumbItem>
    <BreadcrumbItem current>{last}</BreadcrumbItem>
  </Breadcrumb>
);

/** Every level a link, except a level without a page and the current one. */
export const Default: Story = { render: () => <Path /> };

/** The same path in less and less room (D204): levels go from the second one on,
 * then the first, and last the current page's name is cut. */
export const Narrow: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      {[400, 320, 240, 160].map((width) => (
        <div key={width} style={{ width }}>
          <Path label={`${width}`} />
        </div>
      ))}
      <div style={{ width: 200 }}>
        <Path label="A long name" last="Invoice for the second quarter of the year" />
      </div>
    </div>
  ),
};

export const Compact: Story = {
  render: () => (
    <div data-psi-density="compact" style={{ display: "grid", gap: 16 }}>
      <Path label="Wide" />
      <div style={{ width: 240 }}><Path label="Narrow" /></div>
    </div>
  ),
};

export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={{ display: "grid", gap: 16 }}>
      <Path label="Wide" />
      <div style={{ width: 240 }}><Path label="Narrow" /></div>
    </div>
  ),
};

/** In a flex row it takes the room that is left, and gives it back. */
export const InARow: Story = {
  render: () => (
    <div data-testid="row" style={{ display: "flex", gap: 16, alignItems: "center", justifyContent: "space-between", width: 420 }}>
      <Path />
      <Button style={{ flex: "none" }}>Edit</Button>
    </div>
  ),
};

/** D213: an icon before a name, on a link, on a router's link and on the current
 * page. With less room the name is cut and the icon stays. */
export const WithIcons: Story = {
  render: () => {
    const path = (label: string) => (
      <Breadcrumb aria-label={label}>
        <BreadcrumbItem href="#settings" icon={<IconSettings />}>Settings</BreadcrumbItem>
        <BreadcrumbItem icon={<IconUser />}><a href="#people">People</a></BreadcrumbItem>
        <BreadcrumbItem icon={<IconBlocks />} current>Marketing and communications</BreadcrumbItem>
      </Breadcrumb>
    );
    return (
      <div style={{ display: "grid", gap: 16 }}>
        {path("Wide")}
        <div style={{ width: 180 }}>{path("Narrow")}</div>
      </div>
    );
  },
};
