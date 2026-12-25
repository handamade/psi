/** The inherited props an app cannot do without, by component (D208). Each is
 * React's own prop on a native element, so the props table leaves it out with
 * some 250 others: `Switch`'s table named neither `checked` nor `onChange`.
 * They go into the manifest as `nativeProps` and into a table of their own on
 * the docs page, which the MCP's `get` returns.
 *
 * Only props with something to say. The types are read from React's; the build
 * stops on a name the component does not inherit. */

const onChange = "Called with the browser's change event when the user changes it.";
const required = "A form that is submitted with it unanswered is stopped by the browser.";
const name = "The name it is submitted under in a form.";
const disabled = "Out of use, out of the tab order and left out of a form.";
const readOnly = "It can be focused, read and copied, and not changed. It is still submitted.";

const choice = (event: string) => ({
  checked: "Whether it is on, for controlled use. Pair it with `onChange`.",
  defaultChecked: "Whether it starts on, for uncontrolled use.",
  onChange: `Called with the browser's change event. Read \`${event}\`.`,
  disabled,
  name,
  required: "A form that is submitted while it is off is stopped by the browser.",
});

const text = {
  value: "The text, for controlled use. Pair it with `onChange`.",
  defaultValue: "The text it starts with, for uncontrolled use.",
  onChange: `${onChange} Read \`event.target.value\`.`,
  disabled,
  readOnly,
  required,
  name,
  autoComplete: 'What the browser may fill in, such as `"email"` or `"one-time-code"`.',
};

const field = { disabled, readOnly, required };

const press = {
  onClick: "Called when it is pressed, by pointer, *Enter* or *Space*.",
  disabled: 'Out of use and out of the tab order. `aria-disabled="true"` looks the same and keeps it focusable, so that a reader can learn why.',
};

export const NATIVE_PROPS: Record<string, Record<string, string>> = {
  Button: press,
  IconButton: press,
  FileTrigger: { disabled: press.disabled },
  Input: { ...text, inputMode: 'Which keyboard a phone shows, such as `"numeric"`.' },
  Textarea: text,
  Select: {
    value: "The value of the chosen `<option>`, for controlled use. Pair it with `onChange`.",
    defaultValue: "The value it starts with, for uncontrolled use.",
    onChange: `${onChange} Read \`event.target.value\`.`,
    disabled,
    required,
    name,
  },
  Checkbox: choice("event.target.checked"),
  Switch: { ...choice("event.target.checked"), value: 'What is submitted under `name` while it is on. Without it, `"on"`.' },
  FileInput: {
    accept: 'The kinds of file the picker offers, such as `".csv,text/csv"`. A hint, not a check.',
    disabled,
    required: "A form that is submitted with no file is stopped by the browser.",
    name,
  },
  NumberInput: field,
  DatePicker: field,
  Combobox: { readOnly },
  Link: {
    target: 'Where it opens. `"_blank"` is a new tab.',
    rel: 'Its relation to the page, such as `"noreferrer"`.',
    onClick: "Called when it is followed, before the browser goes there. `event.preventDefault()` stops it.",
  },
};
