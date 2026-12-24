import React from "react";
import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Popover } from "./Popover.js";
import type { PopoverPlacement } from "./Popover.js";
import { Button } from "../Button/Button.js";
import { Combobox } from "../Combobox/Combobox.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Field } from "../Field/Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { Input } from "../Input/Input.js";
import { Link } from "../Link/Link.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { Select } from "../Select/Select.js";
import { Stack } from "../Stack/Stack.js";
import { Text } from "../Text/Text.js";
import { Toolbar } from "../Toolbar/Toolbar.js";
import { Tooltip } from "../Tooltip/Tooltip.js";

const meta: Meta<typeof Popover> = {
  title: "Components/Popover",
  component: Popover,
};
export default meta;

type Story = StoryObj<typeof Popover>;

const Form = ({ onApply }: { onApply?: () => void }) => (
  <Stack gap={16}>
    <FieldStack gap={16}>
      <Field label="Payee">
        <Input />
      </Field>
      <Field label="Status">
        <Select>
          <option>Any</option>
          <option>Pending</option>
        </Select>
      </Field>
    </FieldStack>
    <Toolbar>
      <Button variant="accent" onClick={onApply}>
        Apply
      </Button>
      <Button variant="ghost">Clear</Button>
    </Toolbar>
  </Stack>
);

/** An empty page would be as low as the trigger, and the panel in the top layer
 * adds nothing to its height: these give it room. */
const Room = ({ children, height = 320 }: { children: ReactNode; height?: number }) => (
  <div style={{ minHeight: height }}>{children}</div>
);

/** A filter form, as wide as `width` says. */
export const Default: Story = {
  render: () => (
    <Room>
      <Popover defaultOpen width={320} aria-label="Filters" trigger={<Button variant="neutral">Filters</Button>}>
        <Form />
      </Popover>
    </Room>
  ),
};

/** Without `width`: as wide as its text, up to 400px. */
export const Explanation: Story = {
  render: () => (
    <Room height={200}>
      <Popover defaultOpen aria-labelledby="hold" trigger={<Button variant="neutral">Why is this on hold?</Button>}>
        <Stack gap={8} align="start">
          <Text as="h2" size={16} weight="medium" id="hold">
            On hold
          </Text>
          <Text>The payee's bank details changed this week. We check them before we send money there.</Text>
          <Link href="#checks">How we check payees</Link>
        </Stack>
      </Popover>
    </Room>
  ),
};

/** Nothing inside takes focus, so the panel does, and draws the ring inside its edge. */
export const NothingToFocus: Story = {
  render: () => (
    <Room height={120}>
      <Popover defaultOpen aria-label="Rate" trigger={<Button variant="neutral">1.0845</Button>}>
        Read at 14:05.
      </Popover>
    </Room>
  ),
};

/** Compact density (D196): the padding, the text and the controls. */
export const Compact: Story = {
  render: () => (
    <div data-psi-density="compact">
      <Room>
        <Popover defaultOpen width={240} aria-label="Filters" trigger={<Button variant="neutral">Filters</Button>}>
          <Form />
        </Popover>
      </Room>
    </div>
  ),
};

/** Longer than the room below its trigger: it scrolls. */
export const Long: Story = {
  render: () => (
    <Room height={400}>
      <Popover defaultOpen width={240} aria-label="Notes" trigger={<Button variant="neutral">Notes</Button>}>
        <Stack gap={12}>
          {Array.from({ length: 30 }, (_, n) => (
            <Text key={n}>Note {n + 1}</Text>
          ))}
        </Stack>
      </Popover>
    </Room>
  ),
};

function placementStory(placement: PopoverPlacement): Story {
  return {
    render: () => (
      <div style={{ padding: "120px 240px" }}>
        <Popover
          defaultOpen
          placement={placement}
          aria-label={placement}
          trigger={<Button variant="neutral">{placement}</Button>}
        >
          <Text style={{ width: 200 }}>Hangs from one corner of its trigger.</Text>
        </Popover>
      </div>
    ),
  };
}

export const PlacementBottomStart: Story = placementStory("bottom-start");
export const PlacementBottomEnd: Story = placementStory("bottom-end");
export const PlacementTopStart: Story = placementStory("top-start");
export const PlacementTopEnd: Story = placementStory("top-end");

function Playground() {
  const [menu, setMenu] = React.useState(false);
  const [count, setCount] = React.useState(0);
  const [log, setLog] = React.useState<string[]>([]);
  return (
    <Stack gap={16}>
      <Toolbar>
        <Popover
          width={320}
          aria-label="Everything"
          onClose={(reason) => setLog((l) => [...l, reason])}
          trigger={<Button variant="neutral">Open</Button>}
        >
          <Stack gap={12}>
            <Field label="Name">
              <Input />
            </Field>
            <Field label="Status">
              <Select>
                <option>Any</option>
                <option>Paid</option>
              </Select>
            </Field>
            <Field label="City">
              <Combobox
                options={[
                  { value: "b", label: "Berlin" },
                  { value: "v", label: "Vienna" },
                ]}
              />
            </Field>
            <Toolbar>
              <Menu
                open={menu}
                onClose={() => setMenu(false)}
                trigger={<Button onClick={() => setMenu(true)}>More</Button>}
              >
                <MenuItem onSelect={() => {}}>Duplicate</MenuItem>
              </Menu>
              <Tooltip content="A hint">
                <Button>Hinted</Button>
              </Tooltip>
              <Popover aria-label="Inner" trigger={<Button>Inner</Button>}>
                <Button>Deep</Button>
              </Popover>
            </Toolbar>
          </Stack>
        </Popover>
        <Button onClick={() => setCount(count + 1)}>Outside {count}</Button>
      </Toolbar>
      <Text data-testid="log">{log.join(" ")}</Text>
    </Stack>
  );
}

/** Every Psi part that opens something, inside one. For the browser tests. */
export const WithOtherParts: Story = { render: () => <Playground /> };

function Nested() {
  const [open, setOpen] = React.useState(true);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Export</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Export" width={400}>
        <Popover defaultOpen width={320} aria-label="Columns" trigger={<Button variant="neutral">Columns</Button>}>
          <Form onApply={() => setOpen(false)} />
        </Popover>
      </Dialog>
    </>
  );
}

/** In a Dialog, and past its lower edge. Apply closes the Dialog only. */
export const InADialog: Story = { render: () => <Nested /> };

/** Both ways to a Dialog, with the Dialog before or after the Popover in the
 * page: React runs their effects in that order. */
function HandOff({ name, first }: { name: string; first?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const dialog = (
    <Dialog open={asking} onClose={() => setAsking(false)} title="Remove the filter?" width={400}>
      <Button
        variant="danger"
        onClick={() => {
          setAsking(false);
          setOpen(false);
        }}
      >
        Remove
      </Button>
    </Dialog>
  );
  return (
    <>
      {first && dialog}
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        aria-label={name}
        trigger={
          <Button variant="neutral" onClick={() => setOpen(true)}>
            {name}
          </Button>
        }
      >
        <Toolbar>
          <Button
            onClick={() => {
              setOpen(false);
              setAsking(true);
            }}
          >
            Close and ask
          </Button>
          <Button onClick={() => setAsking(true)}>Ask on top</Button>
        </Toolbar>
      </Popover>
      {!first && dialog}
    </>
  );
}

/** A Dialog opened from a button inside. For the browser tests. */
export const ToADialog: Story = {
  render: () => (
    <Toolbar>
      <HandOff name="Dialog first" first />
      <HandOff name="Dialog after" />
    </Toolbar>
  ),
};
