import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Banner } from "../../Banner/Banner.js";
import { Button } from "../../Button/Button.js";
import { Dialog } from "../../Dialog/Dialog.js";
import { InlineAlert } from "../../InlineAlert/InlineAlert.js";
import { Stack } from "../../Stack/Stack.js";

/** Banner and InlineAlert together: what they share. */
const meta: Meta = { title: "Feedback/Messages" };
export default meta;

function FocusDemo() {
  const [banner, setBanner] = useState(true);
  const [draft, setDraft] = useState(true);
  const [failed, setFailed] = useState(true);
  const [importing, setImporting] = useState(false);
  const [refused, setRefused] = useState(true);
  return (
    <Stack gap={16}>
      {banner && (
        <Banner
          variant="warning"
          action={<Button variant="ghost" size={32} onClick={() => setImporting(true)}>Review</Button>}
          onDismiss={() => setBanner(false)}
          dismissLabel="Dismiss banner"
        >
          Your trial ends in 3 days.
        </Banner>
      )}
      <div>
        <Button size={32}>Save</Button>
      </div>
      {draft && (
        <InlineAlert action={<Button variant="ghost" size={32} onClick={() => setDraft(false)}>Discard</Button>}>
          You have an unsaved draft.
        </InlineAlert>
      )}
      <InlineAlert
        variant={failed ? "danger" : "neutral"}
        action={failed && <Button variant="ghost" size={32} onClick={() => setFailed(false)}>Retry</Button>}
      >
        {failed ? "The import failed." : "Trying again."}
      </InlineAlert>
      <div>
        <Button size={32} onClick={() => setImporting(true)}>Open import</Button>
      </div>
      <Dialog
        open={importing}
        onClose={() => setImporting(false)}
        title="Import"
        footer={<Button variant="accent" size={32}>Upload</Button>}
      >
        {refused && (
          <InlineAlert
            variant="danger"
            action={
              <Button variant="ghost" size={32} aria-label="Discard in dialog" onClick={() => setRefused(false)}>
                Discard
              </Button>
            }
          >
            The file has no header row.
          </InlineAlert>
        )}
      </Dialog>
    </Stack>
  );
}

/** D176: dismiss a message, or press an action that goes away, and focus is
 * back where it was. */
export const Focus: StoryObj = { render: () => <FocusDemo /> };
