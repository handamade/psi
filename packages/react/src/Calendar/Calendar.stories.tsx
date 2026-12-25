import type { Meta, StoryObj } from "@storybook/react-vite";
import { Calendar } from "./Calendar.js";

const meta: Meta<typeof Calendar> = {
  title: "Components/Calendar",
  component: Calendar,
  // Never the real day: a picture of it would change at midnight.
  args: { "aria-label": "Trade date", locale: "en-GB", today: "2026-12-24" },
};
export default meta;
type Story = StoryObj<typeof Calendar>;

const weekends = (_: string, weekday: number) => weekday === 0 || weekday === 6;

/** A chosen day, today, weekends switched off, and a day the app worked out. */
export const Default: Story = {
  args: {
    defaultValue: "2026-12-22",
    isDateUnavailable: weekends,
    marks: [{ date: "2026-12-29", label: "Settlement date" }],
  },
};

const holidays: Record<string, string> = { "2026-12-25": "Bank holiday", "2026-12-28": "Bank holiday" };

/** Why a day is off (D210): on the line under the days, for the day under the
 * pointer or with the focus. */
export const Reasons: Story = {
  args: { defaultValue: "2026-12-25", isDateUnavailable: (date, weekday) => holidays[date] ?? weekends(date, weekday) },
};

/** The month before `min` cannot be opened. */
export const Limits: Story = { args: { min: "2026-12-10", max: "2027-02-15" } };

/** Six rows, and the week starts on Sunday: the most a month can need. */
export const SixWeeks: Story = { args: { locale: "en-US", defaultValue: "2027-05-31", marks: [{ date: "2027-05-31", label: "Payment due" }] } };

export const German: Story = { args: { locale: "de", defaultValue: "2026-12-22" } };

export const RightToLeft: Story = {
  args: { locale: "ar-EG", "aria-label": "تاريخ الصفقة", defaultValue: "2026-12-22", marks: [{ date: "2026-12-29", label: "تاريخ التسوية" }] },
  render: (args) => (
    <div dir="rtl">
      <Calendar {...args} />
    </div>
  ),
};

export const Compact: Story = {
  args: Default.args,
  render: (args) => (
    <div data-psi-density="compact">
      <Calendar {...args} />
    </div>
  ),
};
