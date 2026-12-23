import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Field } from "../Field/Field.js";
import { Input } from "../Input/Input.js";
import { LongList } from "../LongList/LongList.js";
import { ScrollRegion } from "../ScrollRegion/ScrollRegion.js";
import { InlineAlert } from "./InlineAlert.js";

/** An InlineAlert sits inside content, so the stories give it a column to
 * sit in. It is not a live region: nothing here announces anything. */
const meta: Meta<typeof InlineAlert> = {
  title: "Feedback/InlineAlert",
  component: InlineAlert,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 480 }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof InlineAlert>;

export const Neutral: Story = {
  args: { variant: "neutral", children: "Scheduled maintenance on Saturday, 02:00 to 04:00 UTC." },
};
export const Success: Story = {
  args: { variant: "success", children: "Your bank account is verified." },
};
export const Warning: Story = {
  args: { variant: "warning", children: "Your trial ends in 3 days." },
};
export const Danger: Story = {
  args: { variant: "danger", children: "We could not reach the payment provider." },
};

export const WithAction: Story = {
  args: {
    variant: "danger",
    title: "Payment failed",
    children: "Your card was declined. Update it to keep your plan active.",
    action: (
      <Button variant="ghost" size={32}>
        Update card
      </Button>
    ),
  },
};

/** D176: below 480px the action goes under the message. */
export const WithActionNarrow: Story = {
  ...WithAction,
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 360 }}>
        <Story />
      </div>
    ),
  ],
};

const refused = Array.from({ length: 18 }, (_, i) => (
  <li key={i} className="psi-tabular">
    Row {i * 7 + 3}: 89310410106543{String(789012 + i * 137)}, already on the list
  </li>
));

/** D176: a list that can be long starts as its first item. The count is in the
 * title. */
export const WithLongList: Story = {
  args: {
    variant: "danger",
    title: "18 of 240 numbers were not added",
    action: <Button variant="ghost" size={32}>Upload again</Button>,
    children: (
      <>
        <p>Correct them in the file and upload it again.</p>
        <LongList aria-label="Numbers that were not added">{refused}</LongList>
      </>
    ),
  },
};

/** D176: a count that stays in view, and a list that scrolls under it. */
export const WithScrollRegion: Story = {
  args: {
    variant: "danger",
    title: "18 of 240 numbers were not added",
    children: (
      <>
        <p>Correct them in the file and upload it again.</p>
        <ScrollRegion aria-label="Numbers that were not added">
          <ul className="psi-m-0" style={{ paddingInlineStart: 20 }}>
            {Array.from({ length: 18 }, (_, i) => (
              <li key={i} className="psi-tabular">
                Row {i * 7 + 3}: 89310410106543{String(789012 + i * 137)}, already on the list
              </li>
            ))}
          </ul>
        </ScrollRegion>
      </>
    ),
  },
};

/** D176: blocks of any kind are 8px apart, also after text with no element. */
export const WithMixedBlocks: Story = {
  args: {
    variant: "warning",
    children: (
      <>
        Two sites need attention:
        <ul>
          <li>Berlin has no contact.</li>
          <li>Paris has two.</li>
        </ul>
        <p>The rest are complete.</p>
        Add the missing contact to continue.
      </>
    ),
  },
};

/** D95: a message passed as a paragraph starts on the icon's line, as bare
 * text does. The browser's paragraph margin is removed. */
export const WithParagraph: Story = {
  args: {
    variant: "danger",
    title: "Request failed",
    children: <p>The server rejected the request. Try again in a few minutes.</p>,
  },
};

/** D95: consecutive paragraphs are 8px apart. */
export const WithParagraphs: Story = {
  args: {
    variant: "danger",
    title: "Request failed",
    children: (
      <>
        <p>The server rejected the request. Try again in a few minutes.</p>
        <p>Reference: 7f3c9a1e-52b4-4d0e-9c61-0a8e2f4d1b77</p>
      </>
    ),
  },
};

/** D197: a Field's hint reads at 4.5:1 on every variant's background. */
export const WithField: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-16)" }}>
      {(["neutral", "success", "warning", "danger"] as const).map((variant) => (
        <InlineAlert key={variant} variant={variant} title="Confirm the number">
          <Field label="Phone" description="With the country code, such as +44.">
            <Input size={32} defaultValue="+44 20 7946 0000" />
          </Field>
        </InlineAlert>
      ))}
    </div>
  ),
};
