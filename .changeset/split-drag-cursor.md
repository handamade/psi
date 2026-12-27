---
"@handamade/psi-react": patch
---

`Split`: pages with many elements load faster.

The rules that give the whole page the resize cursor during a drag made the browser look at the page again for every element that was added, on every page with Psi's styles, also with no `Split` on it. In Chromium a chart with a hidden table of 1,000 rows blocked the page for about 0.9 s while it loaded. It now blocks it for about 0.4 s. A drag looks and works as before.

**Upgrade notes:**

- `Split`: while its handle is dragged, the page's `<html>` element has the attribute `data-psi-split-dragging`, with the split's orientation. It goes when the drag ends or the split is removed.
