import type { Meta, StoryObj } from "@storybook/react-vite";
import { Panel } from "../Panel/Panel.js";
import { LongList } from "./LongList.js";

/** The first item, then "Show 17 more" (D176). In a message it is
 * Feedback/InlineAlert, With Long List. */
const meta: Meta<typeof LongList> = {
  title: "Components/LongList",
  component: LongList,
  args: { "aria-label": "Changed offices" },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 400 }}>
        <Panel>
          <Story />
        </Panel>
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof LongList>;

const offices = (n: number) =>
  Array.from({ length: n }, (_, i) => <li key={i}>Office {i + 1}: new opening hours</li>);

export const Collapsed: Story = { args: { children: offices(6) } };

/** One item would be hidden, so none is. */
export const Two: Story = { args: { children: offices(2) } };

/** The words are the app's, and so is the way the number is written. */
export const Translated: Story = {
  args: {
    "aria-label": "Geänderte Büros",
    moreLabel: (hidden) => `${new Intl.NumberFormat("de").format(hidden)} weitere anzeigen`,
    lessLabel: "Weniger anzeigen",
    children: offices(1240),
  },
};
