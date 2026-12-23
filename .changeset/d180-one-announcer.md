---
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
---

New `PsiProvider` and `useAnnouncer()`: one announcer and one set of words for the app (D180).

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
