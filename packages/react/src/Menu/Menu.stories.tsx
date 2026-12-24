import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Menu } from "./Menu.js";
import { MenuCheckboxItem } from "./MenuCheckboxItem.js";
import { MenuItem } from "./MenuItem.js";
import { MenuRadioGroup } from "./MenuRadioGroup.js";
import { MenuRadioItem } from "./MenuRadioItem.js";
import { MenuSubmenu } from "./MenuSubmenu.js";
import { MenuSeparator } from "./MenuSeparator.js";
import { MenuText } from "./MenuText.js";
import { IconUser } from "../icons/IconUser.js";
import { Button } from "../Button/Button.js";
import type { MenuPlacement } from "./Menu.js";

const meta: Meta<typeof Menu> = {
  title: "Components/Menu",
  component: Menu,
};
export default meta;

type Story = StoryObj<typeof Menu>;

const items = (
  <>
    <MenuItem onSelect={() => {}}>Edit</MenuItem>
    <MenuItem onSelect={() => {}}>Duplicate</MenuItem>
    <MenuSeparator />
    <MenuItem onSelect={() => {}} variant="danger">Delete</MenuItem>
  </>
);

export const Default: Story = {
  args: { open: true, onClose: () => {}, placement: "bottom-start", "aria-label": "Row actions" },
  render: (args) => (
    <Menu {...args} trigger={<Button size={32}>Actions</Button>}>{items}</Menu>
  ),
};

/** One story per placement, deliberately NOT combined into a grid.
 *
 * popover="auto" mutually dismisses: showing one auto popover closes every
 * other open one that is not its ancestor, so four sibling menus cannot be
 * open at once — React runs the four sync effects in tree order and only the
 * last-mounted survives. The old combined `Placements` story rendered exactly
 * one menu and looked broken. Verified directly in the browser:
 *   a.showPopover()  // {a: true,  b: false}
 *   b.showPopover()  // {a: false, b: true}   <- showing b closed a
 * Do not merge these back together. (D58) */
function placementStory(placement: MenuPlacement): Story {
  return {
    args: { open: true, onClose: () => {}, placement, "aria-label": `Menu ${placement}` },
    render: (args) => (
      <div style={{ padding: 120 }}>
        <Menu {...args} trigger={<Button size={32}>{placement}</Button>}>
          {items}
        </Menu>
      </div>
    ),
  };
}

export const PlacementBottomStart: Story = placementStory("bottom-start");
export const PlacementBottomEnd: Story = placementStory("bottom-end");
export const PlacementTopStart: Story = placementStory("top-start");
export const PlacementTopEnd: Story = placementStory("top-end");

export const WithDisabledItem: Story = {
  args: { open: true, onClose: () => {}, placement: "bottom-start", "aria-label": "Row actions" },
  render: (args) => (
    <Menu {...args} trigger={<Button size={32}>Actions</Button>}>
      <MenuItem onSelect={() => {}}>Edit</MenuItem>
      <MenuItem onSelect={() => {}} disabled>Archive</MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={() => {}} variant="danger">Delete</MenuItem>
    </Menu>
  ),
};

/** D99: an account menu with a read-only line last, after the sign-out
 * group, in the secondary foreground. The keyboard skips the line; it is in
 * the accessibility tree as a child of the menu, never a menuitem. */
export const WithText: Story = {
  args: { open: true, onClose: () => {}, placement: "bottom-start", "aria-label": "Account" },
  render: (args) => (
    <Menu
      {...args}
      trigger={
        <Button variant="ghost" size={32}>
          <IconUser aria-hidden="true" />
          <span>Alexandra Konstantinou</span>
        </Button>
      }
    >
      <MenuItem onSelect={() => {}}>Profile</MenuItem>
      <MenuItem onSelect={() => {}}>Settings</MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={() => {}}>Sign out</MenuItem>
      <MenuSeparator />
      <MenuText>Build 1.4.2 (3f9c2a1)</MenuText>
    </Menu>
  ),
};

/** Forces the sub-anchor-floor branch so VR captures the fallback placement
 * rather than trusting whatever the CI browser happens to support.
 *
 * Both halves are required, and each was verified in a browser. Stubbing
 * `CSS.supports` only convinces *our JS* the feature is missing; the browser
 * still evaluates `@supports (anchor-name: --x)` itself and keeps applying
 * `position-area`, which overrides the JS branch's inline `top`/`left`. Left
 * alone, the popover lands at the viewport corner instead of under its
 * trigger. Two details bite here: `!important` is needed because the CSS
 * module's `.menu[data-placement="..."]` is specificity (0,2,0), and the
 * reset value must be `none` — `position-area`'s initial value is `none`, so
 * `normal` is invalid and gets dropped silently, !important or not. */
export const FallbackPlacement: Story = {
  decorators: [
    (StoryFn) => {
      // The stub is installed during render so it is in place for every
      // phase the story might read it from — render, layout effect, or
      // passive effect. Installing it in an effect would couple this story
      // to which effect kind usePopupPlacement happens to use internally,
      // and would silently stop forcing the fallback branch if that ever
      // changed. Only the *restore* can be deferred. (D58)
      const originalRef = React.useRef<typeof CSS.supports | null>(null);
      const stubRef = React.useRef<typeof CSS.supports | null>(null);
      if (originalRef.current === null) {
        const original = CSS.supports.bind(CSS);
        originalRef.current = original;
        const stub = ((prop: string, value?: string) =>
          prop === "anchor-name" ? false : original(prop, value as string)) as typeof CSS.supports;
        stubRef.current = stub;
        CSS.supports = stub;
      }
      // Storybook keeps ONE preview iframe for the whole session, so an
      // unrestored CSS.supports leaks into every later story and into the
      // autodocs page (tags: ["autodocs"] is global in preview.ts). Restore
      // only if CSS.supports is still exactly the stub this instance
      // installed — if a concurrent instance's stub is in place instead
      // (e.g. StrictMode double-render remounting hooks), overwriting it
      // would stomp that instance's install rather than being a no-op. (D58)
      // The converse hazard: under a StrictMode remount, this cleanup also
      // fires for the *first* mount's effect while the story is still
      // mounted (mount → cleanup → mount is how StrictMode probes for
      // missing cleanup), restoring native CSS.supports and silently
      // un-forcing the fallback branch before the story that needs it ever
      // renders visibly. Storybook does not enable StrictMode today
      // (apps/storybook/.storybook/main.ts sets no `reactStrictMode`), so
      // this is currently inert — noted so it isn't rediscovered the hard
      // way if that ever changes.
      React.useEffect(
        () => () => {
          if (originalRef.current && CSS.supports === stubRef.current) {
            CSS.supports = originalRef.current;
          }
        },
        [],
      );
      return (
        <div data-psi-fallback-probe>
          {/* Scoped to this story's subtree, not the document: the old
              [data-psi-menu] selector killed position-area for every menu on
              the autodocs page. (D58) */}
          <style>{`[data-psi-fallback-probe] [data-psi-menu] { position-area: none !important; position-try-fallbacks: none !important; }`}</style>
          <StoryFn />
        </div>
      );
    },
  ],
  args: { open: true, onClose: () => {}, placement: "bottom-start", "aria-label": "Row actions" },
  render: (args) => (
    <Menu {...args} trigger={<Button size={32}>Actions</Button>}>{items}</Menu>
  ),
};

/** Two menus sharing one `openId` — the shape of the `row-actions` pattern.
 *  Exists to pin D58: switching from A to B must leave B open. `onClose` is
 *  written the naive way on purpose; the component, not the consumer, is what
 *  has to make that correct. Driven by `apps/storybook/vr/menu.interaction.spec.ts`. */
function SwitchingDemo() {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [lastReason, setLastReason] = React.useState<string>("none");

  return (
    <div style={{ display: "flex", gap: 24, padding: 40, alignItems: "flex-start" }}>
      {(["a", "b"] as const).map((id) => (
        <Menu
          key={id}
          open={openId === id}
          onClose={(reason) => {
            setLastReason(reason);
            setOpenId(null);
          }}
          aria-label={`Menu ${id}`}
          trigger={
            <Button
              size={32}
              onClick={() => setOpenId((current) => (current === id ? null : id))}
            >
              {id.toUpperCase()}
            </Button>
          }
        >
          <MenuItem onSelect={() => {}}>Edit</MenuItem>
          <MenuItem onSelect={() => {}}>Duplicate</MenuItem>
        </Menu>
      ))}
      <span data-testid="last-reason">{lastReason}</span>
    </div>
  );
}

export const SwitchingBetweenMenus: Story = {
  render: () => <SwitchingDemo />,
};

/** D131: a menu longer than `--psi-popup-max-height` (320px) stops there and
 * scrolls; the arrow keys keep the focused item in view. Before D131, 43
 * items ran 1,567px down a 768px window. Driven by
 * `apps/storybook/vr/menu.interaction.spec.ts`. */
const countries = [
  "Argentina", "Australia", "Austria", "Belgium", "Brazil", "Canada", "Chile",
  "Colombia", "Czechia", "Denmark", "Egypt", "Estonia", "Finland", "France",
  "Germany", "Greece", "Hungary", "Iceland", "India", "Indonesia", "Ireland",
  "Israel", "Italy", "Japan", "Kenya", "Latvia", "Lithuania", "Mexico",
  "Morocco", "Netherlands", "New Zealand", "Nigeria", "Norway", "Peru",
  "Poland", "Portugal", "Romania", "Spain", "Sweden", "Switzerland",
];

export const LongMenu: Story = {
  args: { open: true, onClose: () => {}, placement: "bottom-start", "aria-label": "Move to" },
  render: (args) => (
    <Menu {...args} trigger={<Button size={32}>Move to</Button>}>
      {countries.map((country) => (
        <MenuItem key={country} onSelect={() => {}}>{country}</MenuItem>
      ))}
    </Menu>
  ),
};

/** D131: a consumer that keeps the menu open on item-select and removes the
 * chosen item. Focus moves to the item now at its position, never to the
 * page; an emptied menu holds focus itself. Driven by
 * `apps/storybook/vr/menu.interaction.spec.ts`. */
function RemovingDemo() {
  const [open, setOpen] = React.useState(true);
  const [labels, setLabels] = React.useState(["Build failed", "Review requested", "Invite accepted"]);
  const [lastReason, setLastReason] = React.useState<string>("none");
  return (
    <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
      <Menu
        open={open}
        onClose={(reason) => {
          setLastReason(reason);
          if (reason !== "item-select") setOpen(false);
        }}
        aria-label="Notifications"
        trigger={<Button size={32} onClick={() => setOpen((o) => !o)}>Notifications</Button>}
      >
        {labels.map((label) => (
          <MenuItem key={label} onSelect={() => setLabels((all) => all.filter((l) => l !== label))}>
            Dismiss {label}
          </MenuItem>
        ))}
      </Menu>
      <span data-testid="last-reason">{lastReason}</span>
    </div>
  );
}

export const RemovingItems: Story = {
  render: () => <RemovingDemo />,
};

/** D179: no `aria-label`. The trigger's visible label names the menu. */
export const NamedByTrigger: Story = {
  args: { open: true, onClose: () => {} },
  render: (args) => (
    <Menu {...args} trigger={<Button size={32}>Project actions</Button>}>{items}</Menu>
  ),
};

/** D193: one value of several, a setting that is on, and an action. Every label
 * starts on one line. Driven by
 * `apps/storybook/vr/menu-ticks.interaction.spec.ts`. */
function ChoicesDemo() {
  const [open, setOpen] = React.useState(true);
  const [sort, setSort] = React.useState("newest");
  const [archived, setArchived] = React.useState(true);
  return (
    <Menu
      open={open}
      onClose={() => setOpen(false)}
      trigger={<Button size={32} onClick={() => setOpen((o) => !o)}>View</Button>}
    >
      <MenuText id="sort-by">Sort by</MenuText>
      <MenuRadioGroup aria-labelledby="sort-by" value={sort} onValueChange={setSort}>
        <MenuRadioItem value="newest">Newest first</MenuRadioItem>
        <MenuRadioItem value="oldest">Oldest first</MenuRadioItem>
        <MenuRadioItem value="price" disabled>By price</MenuRadioItem>
      </MenuRadioGroup>
      <MenuSeparator />
      <MenuCheckboxItem checked={archived} onCheckedChange={setArchived}>Show archived</MenuCheckboxItem>
      <MenuSeparator />
      <MenuItem onSelect={() => {}}>Reset the view</MenuItem>
    </Menu>
  );
}

export const Choices: Story = {
  render: () => <ChoicesDemo />,
};

/** Opens the menu's submenu as a pointer does, once the menu shows: a submenu
 * keeps its own state, so a story cannot pass it. */
function OpenSubmenu({ children, name }: { children: React.ReactNode; name: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const item = Array.from(ref.current!.querySelectorAll("[aria-haspopup='menu'][role='menuitem']")).find(
      (el) => el.textContent === name,
    );
    if (item?.getAttribute("aria-expanded") === "false") item.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
  }, [name]);
  return <div ref={ref}>{children}</div>;
}

function SubmenuDemo({ onSelect = () => {} }: { onSelect?: (what: string) => void }) {
  const [open, setOpen] = React.useState(true);
  const [notify, setNotify] = React.useState(true);
  return (
    <Menu open={open} onClose={() => setOpen(false)} trigger={<Button onClick={() => setOpen(!open)}>Actions</Button>}>
      <MenuItem onSelect={() => onSelect("Rename")}>Rename</MenuItem>
      <MenuSubmenu label="Move to">
        <MenuItem onSelect={() => onSelect("Inbox")}>Inbox</MenuItem>
        <MenuItem onSelect={() => onSelect("Archive")}>Archive</MenuItem>
        <MenuItem onSelect={() => onSelect("Waiting for a reply")}>Waiting for a reply</MenuItem>
        <MenuSeparator />
        <MenuCheckboxItem checked={notify} onCheckedChange={setNotify} closeOnSelect={false}>Tell the team</MenuCheckboxItem>
      </MenuSubmenu>
      <MenuSubmenu label="Share">
        <MenuItem onSelect={() => onSelect("By email")}>By email</MenuItem>
        <MenuItem onSelect={() => onSelect("Copy link")}>Copy link</MenuItem>
      </MenuSubmenu>
      <MenuSubmenu label="Export" disabled>
        <MenuItem onSelect={() => {}}>CSV</MenuItem>
      </MenuSubmenu>
      <MenuSeparator />
      <MenuItem variant="danger" onSelect={() => onSelect("Delete")}>Delete</MenuItem>
    </Menu>
  );
}

/** An item that opens another menu beside it (D204). */
export const Submenu: Story = {
  render: () => (
    <OpenSubmenu name="Move to">
      <div style={{ minHeight: 280 }}><SubmenuDemo /></div>
    </OpenSubmenu>
  ),
};

export const SubmenuCompact: Story = {
  render: () => (
    <OpenSubmenu name="Move to">
      <div data-psi-density="compact" style={{ minHeight: 240 }}><SubmenuDemo /></div>
    </OpenSubmenu>
  ),
};

/** In right-to-left the submenu is on the left, and so is the chevron's point. */
export const SubmenuRightToLeft: Story = {
  render: () => (
    <OpenSubmenu name="Move to">
      <div dir="rtl" style={{ minHeight: 280 }}><SubmenuDemo /></div>
    </OpenSubmenu>
  ),
};

/** Items that are links (D204) look like the others: they can be opened in a new
 * browser tab, and copied. */
function LinksDemo() {
  const [open, setOpen] = React.useState(true);
  return (
    <div style={{ minHeight: 220 }}>
      <Menu open={open} onClose={() => setOpen(false)} trigger={<Button onClick={() => setOpen(!open)}>Card</Button>}>
        <MenuItem href="#open">Open the card</MenuItem>
        <MenuItem><a href="#log">See the log</a></MenuItem>
        <MenuItem href="#limits" disabled>Change the limits</MenuItem>
        <MenuSeparator />
        <MenuItem onSelect={() => {}}>Rename</MenuItem>
      </Menu>
    </div>
  );
}
export const Links: Story = { render: () => <LinksDemo /> };
