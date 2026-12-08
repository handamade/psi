import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileTrigger } from "./FileTrigger.js";

const meta: Meta<typeof FileTrigger> = {
  title: "Components/FileTrigger",
  component: FileTrigger,
  argTypes: { size: { control: "select", options: [24, 32, 40, 48] } },
};

export default meta;
type Story = StoryObj<typeof FileTrigger>;

/** It looks like the Button it is. */
export const Default: Story = {
  args: { children: "Restore a backup", accept: ".sqlite", onFileSelect: () => {} },
};
