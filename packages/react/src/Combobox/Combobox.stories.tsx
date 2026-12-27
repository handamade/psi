import React, { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Combobox } from "./Combobox.js";
import type { ComboboxOption } from "./types.js";
import { Field } from "../Field/Field.js";
import { Toolbar } from "../Toolbar/Toolbar.js";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";

const meta: Meta<typeof Combobox> = {
  title: "Components/Combobox",
  component: Combobox,
};
export default meta;

type Story = StoryObj<typeof Combobox>;

const cities: ComboboxOption[] = [
  { value: "ams", label: "Amsterdam", description: "Netherlands" },
  { value: "ber", label: "Berlin", description: "Germany" },
  { value: "bru", label: "Brussels", description: "Belgium", disabled: true },
  { value: "cph", label: "Copenhagen", description: "Denmark" },
  { value: "lis", label: "Lisbon", description: "Portugal" },
  { value: "osl", label: "Oslo", description: "Norway" },
  { value: "vie", label: "Vienna", description: "Austria" },
  { value: "zrh", label: "Zürich", description: "Switzerland" },
];

const plain: ComboboxOption[] = cities.map(({ value, label }) => ({ value, label }));

const many: ComboboxOption[] = Array.from({ length: 40 }, (_, i) => ({
  value: `item-${i + 1}`,
  label: `Item ${i + 1}`,
}));

const grouped: ComboboxOption[] = [
  { value: "any", label: "Any warehouse" },
  { value: "ams", label: "Amsterdam", group: "Europe" },
  { value: "ber", label: "Berlin", group: "Europe" },
  { value: "lis", label: "Lisbon", group: "Europe", disabled: true },
  { value: "blr", label: "Bengaluru", group: "Asia" },
  { value: "osa", label: "Osaka", group: "Asia" },
];

/** The VR runner opens a list only under its `vr` global, like Tooltip's
 * bubbles (HAN-39): in the canvas and on the docs page every story starts
 * closed, as in an app. Stories named Open… are the ones stories.spec.ts
 * waits on. With `text`, it types; otherwise Arrow Down opens the list. */
function openList(text?: string): Story["play"] {
  return async ({ canvasElement, globals }) => {
    if (!globals.vr) return;
    // The document, not the canvas: a Dialog renders outside it. Wait for
    // the input to be accessible: the play can run before a Dialog's
    // showModal(), while its content is still hidden.
    const doc = canvasElement.ownerDocument;
    const input = (await within(doc.body).findAllByRole("combobox"))[0];
    input.focus();
    if (text) await userEvent.type(input, text);
    else await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(doc.querySelector("[data-psi-combobox-popup]")!.matches(":popover-open")).toBe(true),
    );
  };
}

const column = (width: number, children: React.ReactNode) => (
  <div style={{ inlineSize: width, display: "grid", gap: "var(--psi-space-16)" }}>{children}</div>
);

// ── Closed states ──────────────────────────────────────────────────

export const Default: Story = {
  render: () => column(320, <Combobox options={cities} aria-label="City" placeholder="Search cities" />),
};

export const Sizes: Story = {
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 280px)", alignItems: "start", gap: "var(--psi-space-16)" }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <Combobox key={size} size={size} options={plain} aria-label={`City ${size}`} defaultValue="ber" />
      ))}
      <div />
      {([32, 40, 48] as const).map((size) => (
        <Combobox key={`m${size}`} multiple size={size} options={plain} aria-label={`Cities ${size}`} defaultValue={["ams", "osl"]} />
      ))}
    </div>
  ),
};

/** Picked values wrap inside the control's border, which grows from its
 * 32px height. */
export const Multiple: Story = {
  render: () =>
    column(
      320,
      <>
        <Combobox multiple options={plain} aria-label="Cities" placeholder="Add cities" />
        <Combobox multiple options={plain} aria-label="Cities" defaultValue={["ams", "ber", "cph", "lis", "vie", "zrh"]} />
      </>,
    ),
};

export const Clearable: Story = {
  render: () =>
    column(
      320,
      <>
        <Combobox clearable options={plain} aria-label="City" defaultValue="lis" />
        <Combobox clearable multiple options={plain} aria-label="Cities" defaultValue={["ams", "osl"]} />
      </>,
    ),
};

export const ErrorAndDisabled: Story = {
  render: () =>
    column(
      320,
      <>
        <Combobox error options={plain} aria-label="City" defaultValue="ber" />
        <Combobox disabled options={plain} aria-label="City" defaultValue="ber" />
        <Combobox disabled multiple options={plain} aria-label="Cities" defaultValue={["ams", "osl"]} />
      </>,
    ),
};

/** `readOnly` shows the value and does not let it change: the list does not
 * open, there is no clear button and no Tag can be removed. The text can be
 * selected and copied, and a form still submits the value. */
export const ReadOnly: Story = {
  render: () =>
    column(
      320,
      <>
        <Combobox readOnly clearable options={plain} aria-label="City" defaultValue="ber" />
        <Combobox readOnly clearable multiple options={plain} aria-label="Cities" defaultValue={["ams", "osl"]} />
      </>,
    ),
};

/** A Field wires the label, description, error and required; controlWidth
 * (D125) sizes the Combobox like any Field control. */
export const InField: Story = {
  render: () =>
    column(
      560,
      <>
        <Field label="City" description="Where the order ships from." controlWidth={240}>
          <Combobox options={cities} />
        </Field>
        <Field label="Cities" error="Pick at least one city." required controlWidth={320}>
          <Combobox multiple options={plain} />
        </Field>
      </>,
    ),
};

/** A bare Combobox takes --psi-toolbar-control-width, as a bare input or
 * select does (D77). */
export const InToolbar: Story = {
  render: () => (
    <Toolbar aria-label="Filters">
      <Combobox options={plain} aria-label="City" placeholder="City" />
      <Button size={32}>Apply</Button>
    </Toolbar>
  ),
};

/** The chevron and the clear button sit at inline-end: the left, in right
 * to left. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl">
      {column(
        320,
        <>
          <Combobox clearable options={plain} aria-label="City" defaultValue="ber" />
          <Combobox clearable multiple options={plain} aria-label="Cities" defaultValue={["ams", "osl"]} />
        </>,
      )}
    </div>
  ),
};

/** `filter={false}` hands the list to the caller: here a pretend server
 * that answers after 400ms and returns at most five matches, with a "more"
 * line for a cut-off list. While a read is in flight the last options stay
 * on screen and the listbox is aria-busy. */
export const CallerOwned: Story = {
  render: function CallerOwnedStory() {
    const [text, setText] = useState("");
    const [results, setResults] = useState<ComboboxOption[]>(many.slice(0, 5));
    const [loading, setLoading] = useState(false);
    const [value, setValue] = useState<string | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const total = many.filter((o) => o.label.toLowerCase().includes(text.toLowerCase())).length;
    return column(
      320,
      <Combobox
        options={results}
        filter={false}
        loading={loading}
        value={value}
        onValueChange={setValue}
        inputValue={text}
        onInputChange={(next, reason) => {
          setText(next);
          // A picked or restored label is no search (D211).
          const search = reason === "typed" ? next : "";
          setLoading(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            setResults(many.filter((o) => o.label.toLowerCase().includes(search.toLowerCase())).slice(0, 5));
            setLoading(false);
          }, 400);
        }}
        moreMessage={total > 5 ? `Showing 5 of ${total}. Keep typing to narrow it.` : undefined}
        aria-label="Item"
        placeholder="Search items"
      />,
    );
  },
};

/** Enter on a highlighted option picks it and doesn't submit the form. */
export const InForm: Story = {
  render: function InFormStory() {
    const [submits, setSubmits] = useState(0);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmits((n) => n + 1);
        }}
        style={{ display: "grid", gap: "var(--psi-space-16)", inlineSize: 320 }}
      >
        <Field label="City">
          <Combobox options={plain} name="city" />
        </Field>
        <Button size={32} type="submit">Save</Button>
        <output data-testid="submits">{submits}</output>
      </form>
    );
  },
};

/** `valueLabel` (D134) names a preset value the caller-owned list doesn't
 * hold yet: here item 37, past the first page of five. Opening the list
 * shows the first page; Esc and blur keep "Item 37". */
export const PresetLabel: Story = {
  render: () =>
    column(
      320,
      <Field label="Item">
        <Combobox
          options={many.slice(0, 5)}
          filter={false}
          defaultValue="item-37"
          valueLabel="Item 37"
          name="item"
          moreMessage="Showing 5 of 40. Keep typing to narrow it."
        />
      </Field>,
    ),
};

/** A caller-held open state (D134): while the read has failed, the caller
 * passes `open={false}` and shows the error in the Field, so typing, the
 * arrow keys and the chevron open nothing. Esc restores the picked label and
 * Enter settles the text without submitting. "Try again" hands the list
 * back. */
export const ReadFailed: Story = {
  render: function ReadFailedStory() {
    const [failed, setFailed] = useState(true);
    const [open, setOpen] = useState(false);
    const [submits, setSubmits] = useState(0);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmits((n) => n + 1);
        }}
        style={{ display: "grid", gap: "var(--psi-space-16)", inlineSize: 320, justifyItems: "start" }}
      >
        <Field label="City" error={failed ? "Couldn't load the cities." : undefined}>
          <Combobox
            options={failed ? [] : plain}
            defaultValue="ber"
            valueLabel="Berlin"
            name="city"
            open={failed ? false : open}
            // Drop the requests made while the read is failed: stored, they
            // would open the list by itself the moment the hold ends.
            onOpenChange={(next) => {
              if (!failed) setOpen(next);
            }}
          />
        </Field>
        <Button size={32} type="button" onClick={() => setFailed(false)}>Try again</Button>
        <output data-testid="submits" hidden>{submits}</output>
      </form>
    );
  },
};

// ── Open states (opened under vr) ──────────────────────────────────

export const OpenSingle: Story = {
  render: () => column(320, <Combobox options={cities} aria-label="City" defaultValue="cph" />),
  play: openList(),
};

export const OpenMultiple: Story = {
  render: () => column(320, <Combobox multiple options={cities} aria-label="Cities" defaultValue={["ams", "lis", "vie"]} />),
  play: openList(),
};

export const OpenLoading: Story = {
  render: () => column(320, <Combobox options={[]} filter={false} loading aria-label="City" />),
  play: openList(),
};

/** A later read keeps the options, with no line above them (D159). */
export const OpenLoadingWithOptions: Story = {
  render: () => column(320, <Combobox options={plain.slice(0, 4)} filter={false} loading aria-label="City" />),
  play: openList(),
};

/** Nothing to choose from, and nothing typed (D159). */
export const OpenNoOptions: Story = {
  render: () => column(320, <Combobox options={[]} aria-label="City" />),
  play: openList(),
};

export const OpenNoMatches: Story = {
  render: () => column(320, <Combobox options={plain} aria-label="City" />),
  play: openList("qq"),
};

export const OpenMore: Story = {
  render: () =>
    column(
      320,
      <Combobox
        options={many.slice(0, 5)}
        filter={false}
        moreMessage="Showing 5 of 812. Keep typing to narrow it."
        aria-label="Item"
      />,
    ),
  play: openList(),
};

/** Past --psi-combobox-popup-max-height (the shared 320px popup cap) the
 * list scrolls, keeping the highlighted option in view. */
export const OpenLongList: Story = {
  render: () => column(320, <Combobox options={many} aria-label="Item" />),
  play: openList(),
};

export const OpenInField: Story = {
  render: () =>
    column(
      560,
      <Field label="City" controlWidth={240}>
        <Combobox options={cities} />
      </Field>,
    ),
  play: openList(),
};

export const OpenRightToLeft: Story = {
  render: () => <div dir="rtl">{column(320, <Combobox clearable options={cities} aria-label="City" defaultValue="ber" />)}</div>,
  play: openList(),
};

/** The popup is on the top layer, so it draws above a modal Dialog. Esc in
 * the Combobox closes only the list; the next Esc reaches the Dialog. */
export const OpenInDialog: Story = {
  render: function OpenInDialogStory() {
    const [open, setOpen] = useState(true);
    const [reason, setReason] = useState("none");
    return (
      <>
        <output data-testid="dialog-close">{reason}</output>
        <Dialog
          open={open}
          onClose={(r) => {
            setReason(r);
            setOpen(false);
          }}
          title="Ship an order"
          width={400}
        >
          <Field label="City">
            <Combobox options={cities} />
          </Field>
        </Dialog>
      </>
    );
  },
  play: openList(),
};

/** `valueLabels` (D191) names preset values the options don't hold, as
 * `valueLabel` does for one: items 37 and 38, past the first page of five. */
export const PresetLabels: Story = {
  render: () =>
    column(
      320,
      <Field label="Items">
        <Combobox
          multiple
          options={many.slice(0, 5)}
          filter={false}
          defaultValue={["item-2", "item-37", "item-38"]}
          valueLabels={{ "item-37": "Item 37", "item-38": "Item 38" }}
          moreMessage="Showing 5 of 40. Keep typing to narrow it."
        />
      </Field>,
    ),
};

/** At 24 the clear button and the chevron are drawn 20px wide, and each still
 * takes a press in 24 by 24 (D191). */
export const SmallClearable: Story = {
  render: () => column(200, <Combobox clearable size={24} options={plain} aria-label="City" defaultValue="cph" />),
};

/** `group` on an option (D211) draws the ones that share it under one heading,
 * and the ones without it first. The arrow keys pass the headings by. */
export const OpenGroups: Story = {
  render: () => column(320, <Combobox options={grouped} aria-label="Warehouse" defaultValue="ber" />),
  play: openList(),
};

export const OpenGroupsCompact: Story = {
  render: () => <div data-psi-density="compact">{column(320, <Combobox options={grouped} aria-label="Warehouse" defaultValue="ber" />)}</div>,
  play: openList(),
};

/** `autoHighlight={false}` (D211): typing highlights nothing, so Enter picks
 * only what the arrow keys or the pointer chose. */
export const OpenNoAutoHighlight: Story = {
  render: () => column(320, <Combobox autoHighlight={false} options={plain} aria-label="City" />),
  play: openList("b"),
};

const stripes = (...colors: string[]) => (
  <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true" style={{ flex: "none" }}>
    {colors.map((fill, i) => <rect key={i} y={(12 / colors.length) * i} width="18" height={12 / colors.length} fill={fill} />)}
  </svg>
);
const flags: Record<string, React.ReactNode> = {
  EUR: stripes("#003399"),
  HUF: stripes("#ce2939", "#ffffff", "#477050"),
  PLN: stripes("#ffffff", "#dc143c"),
  UAH: stripes("#0057b7", "#ffd700"),
};
const currencies: ComboboxOption[] = [
  { value: "EUR", label: "Euro", description: "EUR" },
  { value: "HUF", label: "Hungarian forint", description: "HUF" },
  { value: "PLN", label: "Polish zloty", description: "PLN", disabled: true },
  { value: "UAH", label: "Ukrainian hryvnia", description: "UAH" },
];

/** `renderOption` (D226) draws an option. Its `label` and `description` are still
 * what is typed, shown in the field and read out. */
export const OpenDrawnOptions: Story = {
  render: () =>
    column(
      320,
      <Combobox
        options={currencies}
        aria-label="Currency"
        defaultValue="HUF"
        renderOption={({ value, label, description }, { disabled }) => (
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {flags[value]}
            <span style={{ flex: 1 }}>{label}</span>
            <span className={disabled ? undefined : "psi-fg-secondary"}>{description}</span>
          </span>
        )}
      />,
    ),
  play: openList(),
};

/** Driven by the browser tests: a press on the text opens the list, one on the label does not (D226). */
export const PressToOpen: Story = {
  tags: ["no-vr"],
  render: () =>
    column(
      320,
      <Field label="City">
        <Combobox openOnPress clearOnEdit options={plain} defaultValue="ber" name="city" />
      </Field>,
    ),
};

const names = ["Amber", "Basalt", "Cobalt", "Delta", "Ember", "Fjord", "Granite", "Harbor", "Indigo", "Juniper", "Kestrel", "Lumen", "Meridian", "Nimbus", "Onyx", "Prairie"];
const trades = ["Holdings", "Logistics", "Energy", "Foods", "Medical", "Systems", "Partners", "Shipping", "Textiles", "Works"];
/** One in 700 has a name wider than the field. */
const companies: ComboboxOption[] = Array.from({ length: 5000 }, (_, i) => ({
  value: `c${i + 1}`,
  label: `${names[i % 16]} ${trades[(i * 7) % 10]} ${i + 1}${i % 700 === 699 ? " International and Overseas Trading" : ""}`,
}));
const withCodes: ComboboxOption[] = companies.map((option, i) => ({ ...option, description: `REF ${100001 + i}` }));

/** `manyOptions` (D226) draws only the options in view, so that a list of thousands
 * opens and answers at once. The picked one is in view when it opens. */
export const OpenManyOptions: Story = {
  render: () => column(240, <Combobox manyOptions options={companies} aria-label="Company" defaultValue="c3000" />),
  play: openList(),
};

/** With `renderOption`, and with a second line on some: each option has one height. */
export const OpenManyOptionsDrawn: Story = {
  render: () =>
    column(
      240,
      <Combobox
        manyOptions
        options={withCodes}
        aria-label="Company"
        defaultValue="c2500"
        renderOption={({ label, description }, { disabled }) => (
          <span style={{ display: "flex", justifyContent: "space-between", gap: 24 }}>
            {label}
            <span className={disabled ? undefined : "psi-fg-secondary"}>{description}</span>
          </span>
        )}
      />,
    ),
  play: openList(),
};

export const OpenManyOptionsTwoLines: Story = {
  render: () =>
    column(240, <Combobox manyOptions options={withCodes.map((option, i) => (i % 3 === 1 ? companies[i] : option))} aria-label="Company" defaultValue="c1500" />),
  play: openList(),
};

/** Driven by the browser tests (D226): the long list in a dialog. */
export const ManyOptionsInDialog: Story = {
  tags: ["no-vr"],
  render: function ManyOptionsInDialogStory() {
    const [open, setOpen] = useState(true);
    return (
      <Dialog open={open} onClose={() => setOpen(false)} title="Choose a company" width={400}>
        <Field label="Company">
          <Combobox manyOptions openOnPress clearOnEdit options={companies} defaultValue="c3000" />
        </Field>
      </Dialog>
    );
  },
};

/** Driven by the browser tests (D226): an app that draws some options higher than the rest.
 * The tests set the height of the others through `--row`. */
export const ManyOptionsOfTwoHeights: Story = {
  tags: ["no-vr"],
  render: () =>
    column(
      240,
      <Combobox
        manyOptions
        options={companies}
        aria-label="Company"
        defaultValue="c6"
        renderOption={({ value, label }) => <div style={{ blockSize: Number(value.slice(1)) % 50 === 0 ? 40 : "var(--row, 20px)" }}>{label}</div>}
      />,
    ),
};

const letters = "WMIL1JQT0F";
/** All as long as each other, and none as wide. */
const codes: ComboboxOption[] = Array.from({ length: 5000 }, (_, i) => ({
  value: `k${i}`,
  label: `SKU-${[...String(i * 7919 + 100_000_000)].map((digit) => letters[Number(digit)]).join("")}`,
}));

/** Driven by the browser tests (D226): codes, in a field narrower than they are, and in a wide one. */
export const ManyOptionsOfOneLength: Story = {
  tags: ["no-vr"],
  render: () => column(96, <Combobox manyOptions options={codes} aria-label="Code" />),
};

export const ManyOptionsInAWideField: Story = {
  tags: ["no-vr"],
  render: () => column(600, <Combobox manyOptions options={codes} aria-label="Code" defaultValue="k2000" />),
};

/** Driven by the browser tests (D226): options that the app reads by itself, and that come later. */
export const ManyOptionsThatLoad: Story = {
  tags: ["no-vr"],
  render: function ManyOptionsThatLoadStory() {
    const [shown, setShown] = useState<ComboboxOption[]>([]);
    const [loading, setLoading] = useState(true);
    return column(
      240,
      <>
        <Combobox manyOptions multiple loading={loading} filter={false} options={shown} aria-label="Company" />
        {[5000, 3, 0].map((count) => (
          <button key={count} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => { setShown(companies.slice(0, count)); setLoading(false); }}>
            {`Give ${count}`}
          </button>
        ))}
      </>,
    );
  },
};
