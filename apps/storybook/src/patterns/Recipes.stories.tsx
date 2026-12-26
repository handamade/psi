import type { Meta, StoryObj } from "@storybook/react-vite";
import ApproveSelected from "../../../../packages/docs/examples/table/approve-selected.js";
import ClearFilters from "../../../../packages/docs/examples/toolbar/clear-filters.js";
import DependentField from "../../../../packages/docs/examples/toolbar/dependent-field.js";

/** The docs examples that the Forms and the Focus guide quote (D228), mounted as
 * they are published. `vr/recipes.interaction.spec.ts` tries what the guides
 * promise: where focus is, what stays and what is sent. */
const meta: Meta = {
  title: "Patterns/Recipes",
};
export default meta;
type Story = StoryObj;

export const AFieldThatDependsOnAnother: Story = { render: () => <DependentField /> };

export const ClearFiltersThatCannotBeRead: Story = { render: () => <ClearFilters /> };

export const ABusyButtonThatLeaves: Story = { render: () => <ApproveSelected /> };
