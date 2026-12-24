import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Select } from "../Select/Select.js";
import { ToastProvider } from "../Toast/ToastProvider.js";
import { useToast } from "../Toast/useToast.js";
import { PsiProvider } from "./PsiProvider.js";
import { useAnnouncer } from "./useAnnouncer.js";

/** One announcer and one set of words (D180). Nothing here has a look of its
 * own, so `no-vr` keeps these stories out of the screenshots; they drive
 * apps/storybook/vr/announcer.interaction.spec.ts. */
const meta: Meta<typeof PsiProvider> = {
  title: "Components/PsiProvider",
  component: PsiProvider,
  tags: ["no-vr"],
};
export default meta;
type Story = StoryObj<typeof PsiProvider>;

function Speaker({ where }: { where: string }) {
  const { announce } = useAnnouncer();
  const toast = useToast();
  return (
    <>
      <Button onClick={() => announce(`Said ${where}`)}>Say {where}</Button>
      <Button onClick={() => void toast.show({ variant: "danger", message: `Failed ${where}` })}>Toast {where}</Button>
    </>
  );
}

function Dialogs() {
  const [open, setOpen] = useState(0);
  const { announce } = useAnnouncer();
  const toast = useToast();
  return (
    <>
      <Speaker where="on the page" />
      <Button onClick={() => setOpen(1)}>Open outer</Button>
      <Dialog open={open > 0} onClose={() => setOpen(0)} title="Outer">
        <Speaker where="in outer" />
        <Button onClick={() => setOpen(2)}>Open inner</Button>
        <Button
          onClick={() => {
            announce("Saved");
            setOpen(0);
          }}
        >
          Save and close
        </Button>
        <Button
          onClick={() => {
            // As after a request: the toast is on the page before the dialog closes.
            setTimeout(() => {
              toast.show({ message: "Saved later" });
              setTimeout(() => setOpen(0), 20);
            }, 0);
          }}
        >
          Save later and close
        </Button>
        <Dialog open={open > 1} onClose={() => setOpen(1)} title="Inner">
          <Speaker where="in inner" />
        </Dialog>
      </Dialog>
    </>
  );
}

export const WithDialogs: Story = {
  render: () => (
    <PsiProvider>
      <ToastProvider duration={600000}>
        <Dialogs />
      </ToastProvider>
    </PsiProvider>
  ),
};

export const ToastsAlone: Story = {
  render: () => (
    <ToastProvider duration={600000}>
      <Dialogs />
    </ToastProvider>
  ),
};

export const Off: Story = {
  render: () => (
    <PsiProvider announce={false}>
      <ToastProvider duration={600000}>
        <Dialogs />
      </ToastProvider>
    </PsiProvider>
  ),
};

/** An app that keeps its ToastRegion in the topmost dialog itself, by watching
 * for one to open, and raises a toast in the step that opens it (D202). */
function MovesTheRegion() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  useEffect(() => {
    const region = document.querySelector<HTMLElement>("[data-psi-toast-region]")!;
    const home = region.parentElement!;
    const place = () => {
      const to = document.querySelector("dialog[open]") ?? home;
      if (region.parentElement === to) return;
      to.append(region);
      region.showPopover();
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true });
    return () => {
      observer.disconnect();
      home.append(region);
    };
  }, []);
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
          toast.show({ message: "Order filled" });
        }}
      >
        Open and toast
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Outer">
        <Speaker where="in outer" />
      </Dialog>
    </>
  );
}

export const RegionMovedByTheApp: Story = {
  render: () => (
    <ToastProvider duration={600000}>
      <MovesTheRegion />
    </ToastProvider>
  ),
};

/** Another library's native modal, opened from a Psi Dialog and outside it in
 * the DOM (D190). */
function WithTheirs({ voice }: { voice?: boolean }) {
  const [open, setOpen] = useState(false);
  const theirs = useRef<HTMLDialogElement>(null);
  const inside = <Speaker where="in theirs" />;
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open outer</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Outer">
        <Speaker where="in outer" />
        <Button onClick={() => theirs.current?.showModal()}>Open theirs</Button>
      </Dialog>
      {createPortal(
        <dialog ref={theirs} aria-label="Theirs">
          {voice ? <PsiProvider announce>{inside}</PsiProvider> : inside}
          <Button onClick={() => theirs.current?.close()}>Close theirs</Button>
        </dialog>,
        document.body,
      )}
    </>
  );
}

export const UnderAnotherModal: Story = {
  render: () => (
    <PsiProvider>
      <ToastProvider duration={600000}>
        <WithTheirs />
      </ToastProvider>
    </PsiProvider>
  ),
};

export const UnderAnotherModalAlone: Story = {
  render: () => (
    <ToastProvider duration={600000}>
      <WithTheirs />
    </ToastProvider>
  ),
};

/** The other modal holds a provider with a voice of its own. */
export const VoiceInAnotherModal: Story = {
  render: () => (
    <PsiProvider>
      <ToastProvider duration={600000}>
        <WithTheirs voice />
      </ToastProvider>
    </PsiProvider>
  ),
};

function LoadingSelect() {
  const [loading, setLoading] = useState(true);
  // On a timer, because the Select speaks only while it has focus.
  const load = () => void setTimeout(() => setLoading(false), 1000);
  return (
    <>
      <label>
        Country
        <Select loading={loading}>
          <option value="fr">France</option>
        </Select>
      </label>
      <Button onClick={load}>Finish loading in a second</Button>
    </>
  );
}

export const SelectInALabel: Story = {
  render: () => (
    <PsiProvider>
      <LoadingSelect />
    </PsiProvider>
  ),
};

export const SelectInALabelAlone: Story = {
  render: () => <LoadingSelect />,
};
