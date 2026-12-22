import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import * as demos from "./preset-demos.js";

/** D169 — the states of the table-toolbar pattern its preset story does not
 * show. The pattern itself is under Patterns/Presets. */
const meta: Meta = { title: "Patterns/Table toolbar" };
export default meta;
type Story = StoryObj;

/** Opened for the camera only: a story starts closed, as on a real screen. */
export const MenuOpen: Story = {
  render: () => <demos.TableToolbar />,
  play: async ({ canvasElement, globals }) => {
    if (!globals.vr) return;
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Export" }));
    await waitFor(() => expect(within(canvasElement).getByRole("menuitem", { name: "PDF" })).toBeVisible());
  },
};

export const ExportRefused: Story = {
  render: () => <demos.TableToolbar />,
  play: async ({ canvasElement, globals }) => {
    if (!globals.vr) return;
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Export" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "PDF" }));
    await canvas.findByRole("alert", {}, { timeout: 3000 });
  },
};

export const ColumnsOpen: Story = {
  render: () => <demos.TableToolbar />,
  play: async ({ canvasElement, globals }) => {
    if (!globals.vr) return;
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Columns" }));
    await waitFor(() => expect(within(canvasElement).getByRole("dialog")).toBeVisible());
  },
};

/** The tags fill the first line, so the actions take a line of their own. */
export const Narrow: Story = {
  render: () => (
    <div style={{ maxInlineSize: 420 }}>
      <demos.TableToolbar />
    </div>
  ),
};

export const NarrowRightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={{ maxInlineSize: 420 }}>
      <demos.TableToolbar />
    </div>
  ),
};

export const Compact: Story = {
  render: () => (
    <div data-psi-density="compact">
      <demos.TableToolbar />
    </div>
  ),
};
