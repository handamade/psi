# @handamade/psi-charts

## 0.46.0

### Minor Changes

- b32330f: New `PsiProvider` and `useAnnouncer()`: one announcer and one set of words for the app (D180).

  - `<PsiProvider>` gives every Psi component one announcer. `Combobox`, `Select`, `Textarea`, `Pagination`, `CursorPagination`, `PointTooltip`, the charts and the toasts speak through its two hidden live regions, and have none of their own. Put it outside `ToastProvider`. It is optional: without it each component speaks for itself, as before.
  - For an app with an announcer of its own, `<PsiProvider announce={false} onAnnounce={(message, { politeness }) => …}>` turns every Psi live region off in one place and hands over each line. A component's own `announce` still wins.
  - `const { announce } = useAnnouncer()` says a line and shows nothing. It needs no `ToastProvider`.
  - `words` sets Psi's fixed words once: the word before struck text, the status words, dismiss and close names, counters, `LongList`'s "Show N more", and the words of `Combobox`, `Select`, `FileInput`, `Table` and others. A prop on the component wins, and the English defaults stay.
  - `PointTooltip` takes `liveRegion={false}` and `onAnnounce`. `BarChart` and `LineChart` take `announce` and `onAnnounce`.
  - A development build warns about a `Combobox`, or a `Select` that loads, inside a hand-written `<label>`: their live text and buttons join the control's name. Use `Field`.

  **Fixed:**

  - A toast or an `announce()` raised while a `Dialog` is open is heard. It used to be silent until the dialog closed.

  **Upgrade notes:**

  - `ToastRegion` and `ToastProvider`: a toast or an announcement raised while a Psi `Dialog` is open is now spoken. If you put a `role="status"` in the dialog for the same text, remove it, or it is said twice.
  - `Dialog`: while it is the topmost open one and the page has a `ToastRegion`, it has two visually hidden `<div data-psi-live-region>` at its end. The page has two more after the `ToastRegion`, until about a second after the last dialog closes.
  - `Combobox` and `Select`: a development build warns when one is inside a `<label>` and its text would join the name.

## 0.45.0

### Minor Changes

- 0772253: New package `@handamade/psi-charts`: `BarChart` (grouped and stacked, vertical and horizontal), `LineChart`, `Sparkline`, `Stat` and `ChartTable`, on visx 4. They take a typed table whose columns say what they hold, so every number and date formats itself, and money is integer minor units with a required currency. Each chart switches to a table, reads by arrow keys through a polite live region, and tells series apart by order, legend, marker shapes and direct labels as well as colour. They draw only with `--psi-chart-*`: six series in order, then Other and comparisons in `--psi-chart-muted`. A page that draws charts imports `@handamade/psi-charts/styles` after the five Psi stylesheets; development builds warn when it is missing. `--psi-chart-muted` now aliases `--psi-border-control` (it was `--psi-fg-tertiary`, under 3:1 in light and acme), and the chart family gains `--psi-chart-focus-ring`. The MCP serves and checks the chart components. (D166)
