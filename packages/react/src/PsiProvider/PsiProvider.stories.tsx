import { useState } from "react";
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

function LoadingSelect() {
  const [loading, setLoading] = useState(true);
  return (
    <>
      <label>
        Country
        <Select loading={loading}>
          <option value="fr">France</option>
        </Select>
      </label>
      <Button onClick={() => setLoading(!loading)}>Toggle loading</Button>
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
