import React, { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Dialog } from "./Dialog.js";
import type { DialogCloseReason } from "./Dialog.js";
import { Button } from "../Button/Button.js";
import { Field } from "../Field/Field.js";
import { Input } from "../Input/Input.js";
import { Checkbox } from "../Checkbox/Checkbox.js";

const meta: Meta<typeof Dialog> = {
  title: "Components/Dialog",
  component: Dialog,
};
export default meta;
type Story = StoryObj<typeof Dialog>;

export const Default: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      title="Delete account?"
      width={400}
      footer={
        <>
          <Button variant="neutral" size={40}>Cancel</Button>
          <Button variant="danger" size={40}>Yes, delete</Button>
        </>
      }
    >
      Deleting the account removes all data. There is no undo.
    </Dialog>
  ),
};

export const FormDialog: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      title="Rename project"
      footer={<Button variant="accent" size={40}>Save</Button>}
    >
      <Field label="Project name" description="Visible to the whole team.">
        <Input size={40} defaultValue="Psi" />
      </Field>
    </Dialog>
  ),
};

export const NoTitle: Story = {
  render: () => (
    <Dialog open onClose={() => {}} aria-label="Quick action">
      Choose an action to continue.
    </Dialog>
  ),
};

export const WithDescription: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      title="Archive project?"
      description="Archived projects are read-only. You can restore one at any time."
      width={400}
      footer={
        <>
          <Button variant="neutral" size={40}>Cancel</Button>
          <Button variant="accent" size={40}>Archive</Button>
        </>
      }
    >
      Members keep access to the files.
    </Dialog>
  ),
};

export const ForcedChoice: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      title="Pick one"
      dismissible={false}
      footer={<Button variant="accent" size={40}>Keep</Button>}
    >
      No escape hatch.
    </Dialog>
  ),
};

/** D101 — a consequential confirmation: focus starts on Cancel, Escape
 * cancels, and there is no close button or backdrop dismissal. */
function ConsequentialConfirmDemo() {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open
      onClose={() => {}}
      title="Delete this device?"
      width={400}
      dismissible={false}
      closeOnEscape
      initialFocus={cancelRef}
      footer={
        <>
          <Button ref={cancelRef} variant="neutral" size={32}>Cancel</Button>
          <Button variant="danger" size={32}>Delete</Button>
        </>
      }
    >
      The device and its history are removed. This cannot be undone.
    </Dialog>
  );
}

export const ConsequentialConfirm: Story = {
  render: () => <ConsequentialConfirmDemo />,
};

/** D101 — the close button with visible text instead of the icon. */
export const TextCloseButton: Story = {
  render: () => (
    <Dialog open onClose={() => {}} title="Device details" closeLabel="Close">
      The close button reads Close.
    </Dialog>
  ),
};

/** D66 — a drawer is a Dialog placement, not a component. */
export const DrawerInlineEnd: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      placement="inline-end"
      title="Transaction detail"
      footer={<Button variant="neutral">Close</Button>}
    >
      <p>Acme Corp — Supplies</p>
      <p>2026-07-14 · $1,240.00</p>
    </Dialog>
  ),
};

export const DrawerInlineStart: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      placement="inline-start"
      width={400}
      title="Filters"
      footer={<Button variant="accent">Apply</Button>}
    >
      <p>Narrow the transaction list.</p>
    </Dialog>
  ),
};

/** Proves the panel scrolls internally so the footer stays reachable. */
export const DrawerLongContent: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      placement="inline-end"
      title="Audit trail"
      footer={<Button variant="neutral">Close</Button>}
    >
      {Array.from({ length: 30 }, (_, i) => (
        <p key={i}>Event {i + 1} — recorded 2026-07-{String((i % 28) + 1).padStart(2, "0")}.</p>
      ))}
    </Dialog>
  ),
};

/** D136 — a Dialog rendered as `{open && <Dialog open />}`. Every dismissal
 * here removes the dialog rather than closing it, and focus must still return
 * to the button that opened it. Drives
 * apps/storybook/vr/dialog-focus.interaction.spec.ts; the camera sees the
 * opener alone. */
function RemovedWhileOpenDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Edit profile</Button>
      {open && (
        <Dialog
          open
          onClose={() => setOpen(false)}
          title="Edit profile"
          footer={
            <Button variant="accent" size={40} onClick={() => setOpen(false)}>
              Save
            </Button>
          }
        >
          <Field label="Name">
            <Input size={40} defaultValue="Ada Lovelace" />
          </Field>
        </Dialog>
      )}
    </>
  );
}

export const RemovedWhileOpen: Story = {
  render: () => <RemovedWhileOpenDemo />,
};

/** D149 harness for apps/storybook/vr/dialog-outside-close.interaction.spec.ts.
 * The consumer ignores onClose, so `open` stays true after any close Dialog
 * did not make, and every reason it reports is listed in the output. Close
 * and Remove are the two exits Psi makes itself: a controlled close and an
 * unmount while open. The camera sees the controls alone. */
function OutsideCloseHarnessDemo() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [escapeCloses, setEscapeCloses] = useState(true);
  const [innerOpen, setInnerOpen] = useState(false);
  const [reasons, setReasons] = useState<Array<DialogCloseReason | `inner:${DialogCloseReason}`>>([]);
  return (
    <>
      <Checkbox checked={escapeCloses} onChange={(e) => setEscapeCloses(e.target.checked)}>
        closeOnEscape
      </Checkbox>
      <Button
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
      >
        Open dialog
      </Button>
      <output aria-label="Close reasons">{reasons.join(",")}</output>
      {mounted && (
        <Dialog
          open={open}
          onClose={(reason) => setReasons((prev) => [...prev, reason])}
          closeOnEscape={escapeCloses}
          title="Outside close"
          footer={
            <>
              <Button variant="neutral" size={40} onClick={() => setOpen(false)}>
                Close
              </Button>
              <Button variant="neutral" size={40} onClick={() => setMounted(false)}>
                Remove
              </Button>
            </>
          }
        >
          <p>Plain text.</p>
          <form method="dialog">
            <Button variant="accent" size={40} type="submit" value="confirmed">
              Confirm
            </Button>
          </form>
          <Button variant="neutral" size={40} onClick={() => setInnerOpen(true)}>
            Open nested
          </Button>
          <Dialog
            open={innerOpen}
            onClose={(reason) => setReasons((prev) => [...prev, `inner:${reason}`])}
            title="Inner dialog"
            footer={
              <Button variant="neutral" size={40} onClick={() => setInnerOpen(false)}>
                Close inner
              </Button>
            }
          >
            <p>Nested.</p>
          </Dialog>
        </Dialog>
      )}
    </>
  );
}

export const OutsideCloseHarness: Story = {
  render: () => <OutsideCloseHarnessDemo />,
};
