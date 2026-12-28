import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { DatePicker } from "../DatePicker/DatePicker.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Input } from "../Input/Input.js";
import { Announcement } from "./Announcement.js";
import { Toast } from "./Toast.js";
import { ToastProvider } from "./ToastProvider.js";
import { ToastRegion } from "./ToastRegion.js";
import { useToast } from "./useToast.js";
import type { ToastOptions } from "./useToast.js";

/** Specimens are deliberately bare `Toast` cards rather than provider-driven
 * ones. Every story becomes a VR baseline, and a self-dismissing toast would
 * make the screenshot depend on timing — `animations: "disabled"` covers the
 * enter animation but not an auto-dismiss timer. In a real app a Toast is
 * always inside a ToastRegion; `InRegion` below shows that shape. */
const meta: Meta<typeof Toast> = { title: "Feedback/Toast", component: Toast };
export default meta;
type Story = StoryObj<typeof Toast>;

export const Neutral: Story = { args: { variant: "neutral", children: "Export queued." } };
export const Success: Story = { args: { variant: "success", children: "Transaction voided." } };
export const Warning: Story = { args: { variant: "warning", children: "Only 3 of 5 rows applied." } };
export const Danger: Story = { args: { variant: "danger", children: "Could not void the transaction." } };

export const WithAction: Story = {
  args: {
    variant: "success",
    children: "Transaction voided.",
    action: (
      <Button variant="ghost" size={32}>
        Undo
      </Button>
    ),
  },
};

/** D190 — a filled action shows its box, so the box ends where the padding
 * starts. With an X after it, it would stand before the X. */
export const WithFilledAction: Story = {
  args: {
    variant: "neutral",
    children: "A new version is ready.",
    action: (
      <Button variant="neutral-subtle" size={32}>
        Reload
      </Button>
    ),
  },
};

export const WithDismiss: Story = {
  args: { variant: "neutral", children: "Export ready.", onDismiss: () => {} },
};

export const WithActionAndDismiss: Story = {
  args: {
    variant: "danger",
    children: "Could not void the transaction.",
    action: (
      <Button variant="ghost" size={32}>
        Retry
      </Button>
    ),
    onDismiss: () => {},
  },
};

export const LongMessage: Story = {
  args: {
    variant: "warning",
    children:
      "Three of the five selected transactions were already reconciled and were skipped; the remaining two were voided.",
    onDismiss: () => {},
  },
};

/** The real shape: toasts live inside a region, which routes them to a polite
 * or assertive live wrapper by variant and pins the stack to a corner on the
 * native top layer. */
export const InRegion: StoryObj<typeof ToastRegion> = {
  render: () => (
    <ToastRegion placement="bottom-end">
      <Toast variant="success" onDismiss={() => {}}>
        Transaction voided.
      </Toast>
      <Toast variant="neutral" onDismiss={() => {}}>
        Export queued.
      </Toast>
      <Toast variant="danger" onDismiss={() => {}}>
        Could not reach the ledger service.
      </Toast>
    </ToastRegion>
  ),
};

/** D83 — politeness is the owner's call, and tone is only the default. The
 * outcome of the user's own action interrupts even though it succeeded, so it
 * is sent `assertive`; the background save stays polite.
 *
 * The stack is grouped by wrapper, polite above assertive (D64), so the
 * assertive success sorts below the polite one regardless of arrival order. */
export const RoutedByPoliteness: StoryObj<typeof ToastRegion> = {
  render: () => (
    <ToastRegion placement="bottom-end">
      <Toast variant="success" politeness="assertive" onDismiss={() => {}}>
        Application accepted.
      </Toast>
      <Toast variant="success" onDismiss={() => {}}>
        Draft saved.
      </Toast>
    </ToastRegion>
  ),
};

/** D83 — an Announcement is spoken and not shown. This story must look like a
 * region holding one toast: the two announcements take no space in the stack.
 * apps/storybook/vr/toast.interaction.spec.ts measures that, and that each one
 * sits in the wrapper its politeness names. */
export const WithAnnouncements: StoryObj<typeof ToastRegion> = {
  render: () => (
    <ToastRegion placement="bottom-end">
      <Toast variant="success" onDismiss={() => {}}>
        Transaction voided.
      </Toast>
      <Announcement>Row 12 updated.</Announcement>
      <Announcement politeness="assertive">2 fields need attention.</Announcement>
    </ToastRegion>
  ),
};

/** Drives apps/storybook/vr/toast.interaction.spec.ts — the top-layer claim
 * jsdom cannot make. A toast raised from inside a modal Dialog must stay
 * visible: Dialog uses showModal(), so a region positioned with z-index rather
 * than popover="manual" would paint under the backdrop.
 *
 * `duration` is effectively infinite so the assertions never race an
 * auto-dismiss, and the story's initial state (no toast) is what VR captures —
 * stable, with no timer running. */
function DialogToastDemo() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      <div style={{ height: 400 }} data-testid="beneath-region">
        Region band overlays this area.
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Void transaction"
        footer={
          <Button
            variant="danger"
            onClick={() => toast.show({ variant: "success", message: "Transaction voided." })}
          >
            Void
          </Button>
        }
      >
        This cannot be undone.
      </Dialog>
    </>
  );
}

export const RaisedFromDialog: StoryObj<typeof ToastProvider> = {
  render: () => (
    <ToastProvider duration={600000} actionDuration={600000}>
      <DialogToastDemo />
    </ToastProvider>
  ),
};

/** D136 — dismissing the toast that holds focus. Drives
 * apps/storybook/vr/toast-focus.interaction.spec.ts: focus moves to the toast
 * now at the dismissed one's position, and once the stack is empty, back to
 * the element that had focus before the region. Durations are effectively
 * infinite so nothing leaves on a timer; the camera sees the button alone. */
function DismissFocusedDemo() {
  const toast = useToast();
  const [count, setCount] = useState(0);
  return (
    <Button
      onClick={() => {
        const n = count + 1;
        setCount(n);
        toast.show({ message: `Draft ${n} saved.` });
      }}
    >
      Save draft
    </Button>
  );
}

export const DismissFocused: StoryObj<typeof ToastProvider> = {
  render: () => (
    <ToastProvider duration={600000} actionDuration={600000}>
      <DismissFocusedDemo />
    </ToastProvider>
  ),
};

/** D190 — which toasts leave, what pauses their timers, and a burst. Drives
 * apps/storybook/vr/toast-timers.interaction.spec.ts, which holds the page's
 * clock. Nothing to look at until a button is pressed, so no screenshot. */
function TimersDemo() {
  const toast = useToast();
  const undoable = () => {
    const id: string = toast.show({
      variant: "success",
      message: "Order cancelled.",
      action: (
        <Button variant="ghost" size={32} onClick={() => toast.dismiss(id)}>
          Undo
        </Button>
      ),
    });
  };
  const fail = (n: number) => toast.show({ variant: "danger", message: `Order ${n} was rejected.` });
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <Button onClick={() => void toast.show({ message: "Draft saved." })}>Save</Button>
      <Button onClick={undoable}>Cancel order</Button>
      <Button onClick={() => void fail(7)}>Fail</Button>
      <Button
        onClick={() => {
          for (let n = 1; n <= 20; n++) {
            if (n === 5) fail(n);
            else toast.show({ variant: "success", message: `Order ${n} filled.` });
          }
        }}
      >
        Burst
      </Button>
      <Button
        onClick={() => {
          for (let n = 1; n <= 20; n++) {
            toast.show({ key: "fills", variant: "success", message: `${n} of 20 orders filled.` });
          }
        }}
      >
        Merged burst
      </Button>
      <Button
        onClick={() => {
          for (let n = 1; n <= 20; n++) fail(n);
        }}
      >
        Fail 20 times
      </Button>
    </div>
  );
}

export const Timers: StoryObj<typeof ToastProvider> = {
  tags: ["no-vr"],
  render: () => (
    <ToastProvider>
      <TimersDemo />
    </ToastProvider>
  ),
};

/** D207 — a toast of many lines, and the key that goes to the stack. Drives
 * apps/storybook/vr/toast-reach.interaction.spec.ts. */
function ReachDemo() {
  const toast = useToast();
  const long = () =>
    toast.show({
      variant: "danger",
      message: Array.from({ length: 10 }, (_, i) => <span key={i} style={{ display: "block" }}>Line {i + 1} of what went wrong.</span>),
    });
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <Button onClick={() => void long()}>Long</Button>
      <Button onClick={() => void toast.show({ variant: "danger", message: "Order 7 was rejected." })}>Short</Button>
      <Input aria-label="Note" />
      <Checkbox aria-label="Agree" />
      <DatePicker aria-label="Due" locale="en-GB" today="2026-12-24" defaultValue="2026-12-24" />
    </div>
  );
}

export const Reach: StoryObj<typeof ToastProvider> = {
  tags: ["no-vr"],
  render: () => (
    <ToastProvider>
      <ReachDemo />
    </ToastProvider>
  ),
};

/** D232 — short news piles up behind the newest, what needs an answer does not,
 * and a closed toast leaves. Drives
 * apps/storybook/vr/toast-stack.interaction.spec.ts, which sets the placement
 * with `?args=placement:top-start`. */
function StackDemo() {
  const toast = useToast();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const say = (options: Partial<ToastOptions> = {}) => {
    setCount((n) => n + 1);
    toast.show({ message: `Draft ${count + 1} saved.`, ...options });
  };
  const longer = "Three of the five selected transactions were already reconciled and were skipped; the remaining two were voided.";
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <Button onClick={() => say()}>Save</Button>
      <Button onClick={() => say({ message: longer })}>Save many</Button>
      <Button onClick={() => say({ key: "sync", message: `Synced ${count + 1} times.` })}>Sync</Button>
      <Button onClick={() => say({ variant: "danger", message: "Could not reach the ledger service." })}>Fail</Button>
      <Button onClick={() => say({ message: "Order cancelled.", action: <Button variant="ghost" size={32}>Undo</Button> })}>
        Cancel order
      </Button>
      <Button
        onClick={() => {
          for (const n of [1, 2, 3]) toast.show({ message: `Row ${n} updated.` });
        }}
      >
        Three at once
      </Button>
      <Button onClick={() => toast.clear()}>Clear</Button>
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Void transaction">
        <Button onClick={() => say()}>Save inside</Button>
      </Dialog>
    </div>
  );
}

export const Stack: StoryObj<typeof ToastProvider> = {
  tags: ["no-vr"],
  args: { placement: "bottom-end", expanded: false, limit: 8, duration: 600000 },
  argTypes: { placement: { control: "select", options: ["top-start", "top-end", "bottom-start", "bottom-end"] } },
  render: ({ placement, expanded, limit, duration }) => (
    <ToastProvider placement={placement} expanded={expanded} limit={limit} duration={duration}>
      <StackDemo />
    </ToastProvider>
  ),
};
