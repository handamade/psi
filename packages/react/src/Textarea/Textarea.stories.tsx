import type { Meta, StoryObj } from "@storybook/react-vite";
import { Textarea } from "./Textarea.js";
import { Field } from "../Field/Field.js";
import { Input } from "../Input/Input.js";

const meta: Meta<typeof Textarea> = {
  title: "Components/Textarea",
  component: Textarea,
  decorators: [(Story) => <div style={{ maxWidth: 480 }}><Story /></div>],
};
export default meta;
type Story = StoryObj<typeof Textarea>;

/** D104: a bounded description in a Field, with the length counter. */
export const WithCounter: Story = {
  render: () => (
    <Field label="Description" description="What happened, and what you expected.">
      <Textarea maxLength={280} defaultValue="The export stopped at 40%." />
    </Field>
  ),
};

/** The Field's error lights the textarea; the counter stays. */
export const WithError: Story = {
  render: () => (
    <Field label="Description" error="Say what happened." required>
      <Textarea maxLength={280} />
    </Field>
  ),
};

/** D175: `softLimit` lets the text run over the limit. The counter says by how much, in the error colour; the
 * form checks the length when it is submitted. The second counter's words are the caller's. */
export const SoftLimit: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <Field label="Summary" description="One or two sentences.">
        <Textarea maxLength={40} softLimit defaultValue="The export stopped at 40% and never came back." />
      </Field>
      <Field label="Zusammenfassung" description="Ein bis zwei Sätze.">
        <Textarea
          maxLength={280}
          softLimit
          defaultValue="Der Export blieb bei 40 % stehen."
          counterLabel={(length, max) =>
            length > max ? `${length - max} Zeichen zu viel, höchstens ${max}` : `${length} von ${max} Zeichen`
          }
        />
      </Field>
    </div>
  ),
};

export const Plain: Story = {
  args: { "aria-label": "Notes", placeholder: "Notes", rows: 4 },
};

/** D199: `size` gives it the text and padding of the fields beside it. The height is its rows. */
export const Sizes: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <div key={size} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, alignItems: "start" }}>
          <Input size={size} aria-label={`Title, ${size}`} defaultValue="Export stopped" />
          <Textarea size={size} rows={1} aria-label={`Notes, ${size}`} defaultValue="Export stopped" />
        </div>
      ))}
    </div>
  ),
};

/** D199: with `maxRows` it grows with its text, then scrolls. */
export const Growing: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <Field label="Empty">
        <Textarea rows={2} maxRows={5} placeholder="Starts at two rows" />
      </Field>
      <Field label="Four lines">
        <Textarea rows={2} maxRows={5} defaultValue={"One\nTwo\nThree\nFour"} />
      </Field>
      <Field label="Past the limit">
        <Textarea rows={2} maxRows={5} defaultValue={"One\nTwo\nThree\nFour\nFive\nSix\nSeven"} />
      </Field>
      <Field label="No limit">
        <Textarea rows={1} maxRows={Infinity} defaultValue={"One\nTwo\nThree\nFour\nFive\nSix\nSeven"} />
      </Field>
    </div>
  ),
};
