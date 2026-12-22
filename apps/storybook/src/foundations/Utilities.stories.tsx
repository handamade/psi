import type { Meta, StoryObj } from "@storybook/react-vite";

/** D179 — the utilities that draw one part of Psi's look on markup Psi did
 * not write. */
const meta: Meta = { title: "Foundations/Utilities" };
export default meta;

type Story = StoryObj;

/** `.psi-popup` is the surface of Menu and of the Combobox popup. Width,
 * font, position and a height cap are the author's. */
export const Popup: Story = {
  render: () => (
    <div className="psi-popup psi-text-14-20-regular" style={{ inlineSize: 240 }}>
      <p className="psi-m-0 psi-px-12 psi-py-8">3 fares match this route.</p>
      <p className="psi-m-0 psi-px-12 psi-py-8 psi-fg-secondary">Updated a minute ago</p>
    </div>
  ),
};

/** `.psi-focus-ring` draws the ring outside its element, `.psi-focus-ring-inset`
 * inside, for one whose outside ring would be clipped. Press Tab. */
export const FocusRing: Story = {
  render: () => (
    <div className="psi-text-14-20-regular" style={{ display: "grid", gap: 24, inlineSize: 320 }}>
      <h2 tabIndex={0} className="psi-focus-ring psi-m-0 psi-text-18-28-medium">Two rows were refused</h2>
      <div style={{ overflow: "hidden" }}>
        <div
          tabIndex={0}
          role="region"
          aria-label="Refused rows"
          className="psi-focus-ring-inset psi-p-12"
          style={{ blockSize: 80, overflow: "auto" }}
        >
          {["AB-1204: no fare for this date.", "AB-1207: the seat is taken.", "AB-1211: the card was declined.", "AB-1215: no fare for this date."].map((row) => (
            <p key={row} className="psi-m-0">{row}</p>
          ))}
        </div>
      </div>
    </div>
  ),
};
