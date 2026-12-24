import type { Meta, StoryObj } from "@storybook/react-vite";
import { Stack } from "../Stack/Stack.js";
import { Text } from "../Text/Text.js";
import { Divider } from "./Divider.js";

const meta: Meta<typeof Divider> = {
  title: "Components/Divider",
  component: Divider,
};
export default meta;
type Story = StoryObj<typeof Divider>;

/** D206: between things in a column, and between things in a row. */
export const Default: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <Stack>
        <Text>The invoice is due on 14 March.</Text>
        <Divider />
        <Stack direction="row" gap={12}>
          <Text>4 items</Text>
          <Divider orientation="vertical" />
          <Text>1.2 kg</Text>
        </Stack>
      </Stack>
    </div>
  ),
};
