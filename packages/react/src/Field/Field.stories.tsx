import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Field } from "./Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { Input } from "../Input/Input.js";
import { DatePicker } from "../DatePicker/DatePicker.js";
import { NumberInput } from "../NumberInput/NumberInput.js";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Select } from "../Select/Select.js";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { Toolbar } from "../Toolbar/Toolbar.js";
import { Switch } from "../Switch/Switch.js";
import { RadioGroup } from "../RadioGroup/RadioGroup.js";
import { Radio } from "../RadioGroup/Radio.js";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.js";
import { Segment } from "../SegmentedControl/Segment.js";
import { Pagination } from "../Pagination/Pagination.js";
import { CursorPagination } from "../CursorPagination/CursorPagination.js";
import { IconButton } from "../IconButton/IconButton.js";
import { IconClose } from "../icons/index.js";
import { useFieldControl } from "./useFieldControl.js";
import "./Field.stories.css";

const meta: Meta<typeof Field> = {
  title: "Components/Field",
  component: Field,
};
export default meta;
type Story = StoryObj<typeof Field>;

export const Default: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 420 }}>
      <Field label="Email" description="Used for sign-in.">
        <Input size={40} type="email" defaultValue="ada@example.com" />
      </Field>
      <Field label="Email" error="That doesn't look like an email." required>
        <Input size={40} type="email" defaultValue="ada@" />
      </Field>
      <Field label="Plan" description="Billed monthly.">
        <Select size={40} defaultValue="pro">
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </Select>
      </Field>
      <Field group label="Notifications" description="Choose your channels.">
        <Checkbox defaultChecked>Email</Checkbox>
        <Switch>Push</Switch>
      </Field>
    </div>
  ),
};

/** D84 — required stated in a word, not by a glyph alone. The word is the
 * label's colour at regular weight and is aria-hidden: the control's
 * `required` is what assistive tech reads. The asterisk row shows the
 * default for comparison. */
export const RequiredText: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 420 }}>
      <Field label="Passport number" required requiredText="(Required)" description="As printed on the passport.">
        <Input size={40} />
      </Field>
      <Field label="Passport number" required description="The default marker.">
        <Input size={40} />
      </Field>
    </div>
  ),
};

/** A control Psi did not write — a combobox-shaped div standing in for one
 * built on another library. `useFieldControl()` gives it the Field's wiring;
 * `.psi-control` draws the border, error, focus ring and the rest (D82, D155). */
function StandInCombobox() {
  const field = useFieldControl();
  return (
    <div
      role="combobox"
      tabIndex={0}
      aria-expanded="false"
      className="psi-control psi-story-stand-in"
      {...field}
    >
      Choose an airline
    </div>
  );
}

/** D84 — `useFieldControl()` joins a custom control to a Field: label
 * association, aria-describedby for the message, aria-invalid and
 * aria-required, all read off the Field. */
export const CustomControl: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 420 }}>
      <Field label="Airline" required requiredText="(Required)" error="Pick one.">
        <StandInCombobox />
      </Field>
    </div>
  ),
};

function FileTrigger({ look = "", disabled }: { look?: string; disabled?: boolean }) {
  const field = useFieldControl({ native: true });
  return (
    <label className={`psi-control psi-story-trigger ${look}`}>
      <input type="file" className="psi-sr-only psi-control-input" disabled={disabled} {...field} />
      Choose a file
    </label>
  );
}

/** D155: a native file input behind a trigger of the consumer's own. The hook's
 * `native` option wires it, and `.psi-control` draws Psi's looks on the trigger
 * from the input's state. Each row: at rest, in error, disabled. First with a
 * border, then borderless, where the edge shows only in error, then borderless
 * on a fill. */
export const FileInput: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      {["", "psi-control-borderless", "psi-control-borderless psi-story-trigger-filled"].map((look) => (
        <div key={look} style={{ display: "grid", gridTemplateColumns: "repeat(3, 200px)", gap: 24 }}>
          <Field label="Passport scan" description="PDF or JPEG.">
            <FileTrigger look={look} />
          </Field>
          <Field label="Passport scan" required requiredText="(Required)" error="Add a scan.">
            <FileTrigger look={look} />
          </Field>
          <Field label="Passport scan" description="Uploaded.">
            <FileTrigger look={look} disabled />
          </Field>
        </div>
      ))}
    </div>
  ),
};

function ReferenceBox() {
  const field = useFieldControl({ native: true });
  return (
    <div className="psi-control psi-story-box">
      <input type="text" className="psi-control-input" defaultValue="AB-1204" {...field} />
      <IconButton size={24} variant="ghost" aria-label="Clear the reference">
        <IconClose />
      </IconButton>
    </div>
  );
}

/** D155: a box that holds an input and a button. The box draws the input's
 * ring. The button draws its own, and does not ring the box. */
export const ControlBox: Story = {
  render: () => (
    <div style={{ maxWidth: 320 }}>
      <Field label="Reference" description="From the invoice.">
        <ReferenceBox />
      </Field>
    </div>
  ),
};

/** D115 — the label beside its control, at every control size. */
export const LabelStart: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <div key={size} style={{ display: "flex", gap: 24 }}>
          <Field label={`Name ${size}`} labelPosition="start">
            <Input size={size} defaultValue="Ada" />
          </Field>
          <Field label={`Rows per page ${size}`} labelPosition="start">
            <Select size={size} defaultValue="50">
              <option value="10">10</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </Select>
          </Field>
        </div>
      ))}
    </div>
  ),
};

/** D125: each step, from a page size to an address. The message line keeps the Field's width, so the
 * postcode's error does not wrap at 120px. Below: a start Field, a Toolbar row whose Field is as wide as
 * its control, and a 480 step in a 360px column, where the control shrinks to the column. */
export const ControlWidth: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, width: 560 }}>
      <Field label="Rows per page" controlWidth={80}>
        <Select size={32} defaultValue="50">
          <option value="25">25</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </Select>
      </Field>
      <Field label="Postcode" controlWidth={120} error="Enter a postcode of five digits.">
        <Input size={32} defaultValue="1011" />
      </Field>
      <Field label="Amount" controlWidth={160}>
        <Input size={32} defaultValue="1,250.00" />
      </Field>
      <Field label="ICCID" controlWidth={240} description="19 or 20 digits.">
        <Input size={32} defaultValue="89490200001234567890" />
      </Field>
      <Field label="Display name" controlWidth={320}>
        <Input size={32} defaultValue="Ada Lovelace" />
      </Field>
      <Field label="Address" controlWidth={480}>
        <Input size={32} defaultValue="Unter den Linden 1, 10117 Berlin" />
      </Field>
      <Field label="ICCID" labelPosition="start" controlWidth={240}>
        <Input size={32} defaultValue="89490200001234567890" />
      </Field>
      <Toolbar align="center" gap={12}>
        <Field label="Rows per page" labelPosition="start" controlWidth={80}>
          <Select size={32} defaultValue="50">
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
          </Select>
        </Field>
      </Toolbar>
      <div data-testid="narrow-column" style={{ display: "grid", gap: 16, width: 360 }}>
        <Field label="Address, in a 360px column" controlWidth={480}>
          <Input size={32} defaultValue="Unter den Linden 1, 10117 Berlin" />
        </Field>
        <Field label="Address" labelPosition="start" controlWidth={480}>
          <Input size={32} defaultValue="Unter den Linden 1, 10117 Berlin" />
        </Field>
      </div>
    </div>
  ),
};

/** D175: `controlWidth="toolbar"` gives a control outside a Toolbar the width of the ones in it, and a control of
 * your own drawn with `.psi-control` takes that width in a Toolbar without asking. */
export const ToolbarWidth: Story = {
  name: "Toolbar width",
  render: () => (
    <div style={{ display: "grid", gap: 24, width: 560 }}>
      <Toolbar aria-label="Filters" align="start" gap={12}>
        <Field label="Owner">
          <Select size={40}>
            <option>Anyone</option>
          </Select>
        </Field>
        <Field label="Reference">
          <ReferenceBox />
        </Field>
      </Toolbar>
      <Field label="Default owner" controlWidth="toolbar" error="Pick an owner, or leave it to the filter.">
        <Select size={40}>
          <option>Anyone</option>
        </Select>
      </Field>
    </div>
  ),
};

const longId = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";

/** D176: an identifier with no space in it wraps in the label and in the message
 * line, and the control keeps its width. */
export const LongStrings: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, inlineSize: 400 }}>
      <Field label={`Checksum ${longId}`} error={`${longId} is not known.`}>
        <Input defaultValue="report.csv" />
      </Field>
      <Field labelPosition="start" label={`Checksum ${longId}`} description={`Last: ${longId}`}>
        <Input defaultValue="report.csv" />
      </Field>
      <FieldStack labelPosition="start">
        <Field label={`Checksum ${longId}`} description={`Last: ${longId}`}>
          <Input defaultValue="report.csv" />
        </Field>
      </FieldStack>
    </div>
  ),
};

/** D191: a page that reads right to left. Every mark, thumb and chevron is on
 * its other side, and the arrow keys follow. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={{ display: "grid", gap: "var(--psi-space-24)", maxInlineSize: 360 }}>
      <Field label="المدينة" description="من أين تُشحن الطلبات.">
        <Select defaultValue="b">
          <option value="a">عمّان</option>
          <option value="b">بيروت</option>
        </Select>
      </Field>
      <Field label="المدى">
        <RtlRange />
      </Field>
      <Field label="التوصيل">
        <RadioGroup defaultValue="slow">
          <Radio value="slow">توصيل عادي يصل خلال ثلاثة إلى خمسة أيام عمل بعد تأكيد الطلب ودفع الفاتورة</Radio>
          <Radio value="fast">توصيل سريع</Radio>
        </RadioGroup>
      </Field>
      <Switch>تنبيهات البريد</Switch>
      <Switch defaultChecked>تنبيهات الرسائل</Switch>
      <Checkbox defaultChecked>أوافق على الشروط</Checkbox>
      <Pagination page={2} pageCount={5} onPageChange={() => {}} />
      <CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} previousLabel="السابق" nextLabel="التالي" />
    </div>
  ),
};

function RtlRange() {
  const [value, setValue] = React.useState("day");
  return (
    <SegmentedControl value={value} onValueChange={setValue}>
      <Segment value="day">يوم</Segment>
      <Segment value="week">أسبوع</Segment>
      <Segment value="month">شهر</Segment>
    </SegmentedControl>
  );
}

interface LeavingProps {
  description?: string;
  error: string;
  /** The error the field starts with; it goes once the field is left with text in it. */
  startError?: string;
  control?: "input" | "number" | "date" | "slider";
  /** The error shows on the field before the one that is left. */
  onOther?: boolean;
  /** The description is a link, which counts as sending. */
  descriptionLink?: boolean;
  inDialog?: boolean;
}

function LeavingForm({ description, error: text, startError, control = "input", onOther, descriptionLink, inDialog }: LeavingProps) {
  const [error, setError] = React.useState(startError);
  const [sent, setSent] = React.useState(0);
  const [announced, setAnnounced] = React.useState<string[]>([]);
  const [agreed, setAgreed] = React.useState(false);
  const form = (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setSent((n) => n + 1);
      }}
      style={{ inlineSize: 320 }}
    >
      <FieldStack>
        <Field label="Limit" error={onOther ? error : undefined}>
          <Input />
        </Field>
        <Field label="Amount" description={descriptionLink ? <a href="#rules" onClick={() => setSent((n) => n + 1)}>Rules</a> : description || undefined} error={onOther ? undefined : error}>
          {control === "number" ? (
            <NumberInput onProblemChange={(problem) => setError(problem ? text : undefined)} />
          ) : control === "date" ? (
            <DatePicker locale="en-GB" today="2026-12-24" onProblemChange={(problem) => setError(problem ? text : undefined)} />
          ) : control === "slider" ? (
            <input type="range" onChange={(event) => setError(Number(event.currentTarget.value) > 60 ? text : undefined)} />
          ) : (
            <Input onBlur={(event) => setError(event.currentTarget.value ? undefined : text)} />
          )}
        </Field>
        <Button type="submit">Send</Button>
        <Checkbox checked={agreed} onChange={(event) => setAgreed(event.currentTarget.checked)}>Agree</Checkbox>
        <Select aria-label="Currency"><option>EUR</option></Select>
        <output data-announced={announced.join("; ")}>Sent {sent}</output>
      </FieldStack>
    </form>
  );
  const page = inDialog ? <Dialog open onClose={() => {}} title="Order">{form}</Dialog> : form;
  return <PsiProvider onAnnounce={(message) => setAnnounced((before) => [...before, String(message)])}>{page}</PsiProvider>;
}

/** An error that comes, or goes, when its control is left, above things to
 * press. Nothing to look at: `vr/field-press.interaction.spec.ts` drives it. */
export const ErrorOnLeaving: StoryObj<typeof LeavingForm> = {
  tags: ["no-vr"],
  render: (args) => <LeavingForm {...args} />,
  args: { description: "", error: "Enter an amount", startError: "", control: "input", onOther: false, descriptionLink: false, inDialog: false },
};
