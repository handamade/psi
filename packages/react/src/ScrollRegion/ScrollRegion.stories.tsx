import type { Meta, StoryObj } from "@storybook/react-vite";
import { Panel } from "../Panel/Panel.js";
import { ScrollRegion } from "./ScrollRegion.js";

/** A box that scrolls. It has a name and is a tab stop, so a keyboard can
 * scroll it (D176). */
const meta: Meta<typeof ScrollRegion> = {
  title: "Components/ScrollRegion",
  component: ScrollRegion,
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
type Story = StoryObj<typeof ScrollRegion>;

const lines = (n: number) =>
  Array.from({ length: n }, (_, i) => <div key={i}>Line {i + 1}: the job copied its files.</div>);

export const Overflowing: Story = {
  args: { "aria-label": "Import log", children: lines(30) },
};
export const Short: Story = {
  args: { "aria-label": "Import log", children: lines(3) },
};
export const OwnHeight: Story = {
  args: { "aria-label": "Import log", maxBlockSize: 120, children: lines(30) },
};
export const LongString: Story = {
  args: { "aria-label": "Token", maxBlockSize: 120, children: "8931".repeat(120) },
};
