---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

`Popover` is new (D198): a panel beside its trigger that holds any content and stays open while the reader works in it, such as a filter form, a colour choice or an explanation with a link.

```tsx
<Popover trigger={<Button>Filters</Button>} aria-label="Filters" width={320}>
  …
</Popover>
```

- It opens and closes by itself, or takes `open`. `onClose` says why it closed: `"esc"`, `"outside"`, `"trigger"` or `"tab"`.
- The page behind stays usable. A press outside closes it and still reaches what was pressed.
- Focus moves inside when it opens and back to its trigger when it closes.
- `Select`, `Combobox`, `Menu`, `Tooltip` and another `Popover` work inside it, and it works inside a `Dialog`.
- It has the look of Psi's other popups, follows compact density, and has component tokens of its own, `--psi-popover-*`.

The pattern `filter-popover` is a Filters button with a form behind it. The guide "Choosing an overlay" says when to use `Tooltip`, `Menu`, `Popover` or `Dialog`.

**Upgrade notes:** none
