// GENERATED FILE — do not hand-edit. Run `tsx scripts/emit-pattern-stories.ts`
// (part of `pnpm build`) to regenerate. One story per packages/react
// patterns.json entry (D77) — every pattern is mounted from a real,
// registered component tree via renderPresetElement, not a hand-copied
// approximation of one, so a pattern's JSON and its story cannot drift
// apart and a new 14th pattern gets a story with no hand-authoring. A pattern
// whose preset is a hand-written module (D169) mounts that module in the demo
// screen preset-demos.tsx gives it.

import type { Meta, StoryObj } from "@storybook/react-vite";
import * as Psi from "../../../../packages/react/src/index.js";
import { renderPresetElement } from "../../../../packages/react/scripts/patterns.js";
import patternsFile from "@handamade/psi-react/patterns.json";
import manifestFile from "@handamade/psi-react/manifest.json";
import * as demos from "./preset-demos.js";

const meta: Meta = {
  title: "Patterns/Presets",
};
export default meta;
type Story = StoryObj;

function preset(id: string, options?: { withOptional: boolean }) {
  const pattern = patternsFile.patterns.find((p) => p.id === id);
  if (!pattern) throw new Error(`emit-pattern-stories: no pattern "${id}" in patterns.json`);
  // A pattern with gaps has no preset to mount; its story renders nothing.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the JSON-imported pattern/manifest data's inferred shape doesn't structurally match Pattern/ManifestComponent, and Psi (a namespace import covering both components and TypeScript types) doesn't structurally match Record<string, ComponentType<any>> — both are genuine, deliberate boundary casts.
  return () => renderPresetElement(pattern as any, manifestFile.components as any, Psi as any, options) ?? <></>;
}

export const AccountMenu: Story = {
  render: preset("account-menu"),
};

export const ActionFeedback: Story = {
  render: preset("action-feedback"),
};

export const ActiveFilters: Story = {
  render: () => <demos.ActiveFilters />,
};

export const Announcer: Story = {
  render: preset("announcer"),
};

export const AppShell: Story = {
  render: () => <demos.AppShell />,
};

export const BulkActionBar: Story = {
  render: preset("bulk-action-bar"),
};

export const ColumnSettings: Story = {
  render: () => <demos.ColumnSettings />,
};

export const CopyableCell: Story = {
  render: preset("copyable-cell"),
};

export const CopyableId: Story = {
  render: preset("copyable-id"),
};

export const CursorPagination: Story = {
  render: preset("cursor-pagination"),
};

export const DataTable: Story = {
  render: preset("data-table"),
};

export const DateRangeFilter: Story = {
  render: () => <demos.DateRangeFilter />,
};

export const DestructiveConfirm: Story = {
  render: preset("destructive-confirm"),
};

export const DestructiveConfirmWithOptional: Story = {
  render: preset("destructive-confirm", { withOptional: true }),
};

export const DetailDrawer: Story = {
  render: preset("detail-drawer"),
};

export const EmptyState: Story = {
  render: preset("empty-state"),
};

export const ExportMenu: Story = {
  render: () => <demos.ExportMenu />,
};

export const FeedbackForm: Story = {
  render: preset("feedback-form"),
};

export const FilterForm: Story = {
  render: preset("filter-form"),
};

export const FilterPopover: Story = {
  render: () => <demos.FilterPopover />,
};

export const FilterToolbar: Story = {
  render: preset("filter-toolbar"),
};

export const FormFeedback: Story = {
  render: preset("form-feedback"),
};

export const LoadingTable: Story = {
  render: preset("loading-table"),
};

export const PageBanner: Story = {
  render: preset("page-banner"),
};

export const RequiredField: Story = {
  render: preset("required-field"),
};

export const RevealOnce: Story = {
  render: preset("reveal-once"),
};

export const RowActions: Story = {
  render: preset("row-actions"),
};

export const SettingsFormRow: Story = {
  render: preset("settings-form-row"),
};

export const SummaryTiles: Story = {
  render: preset("summary-tiles"),
};

export const TabbedWorkspace: Story = {
  render: preset("tabbed-workspace"),
};

export const TablePagination: Story = {
  render: preset("table-pagination"),
};

export const TableToolbar: Story = {
  render: () => <demos.TableToolbar />,
};
