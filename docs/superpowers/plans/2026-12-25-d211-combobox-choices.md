# Combo box and choices (D211): plan

Spec: `docs/superpowers/specs/2026-12-25-d211-combobox-choices-design.md`. Every step is test first.

1. **Placement** (`internal/popup/usePopupPlacement.ts`): every corner fits; the width of `matchWidth` is set before the popup is
   measured; `Menu` and `Combobox` show the popup before they place it. `combobox.module.css`: `self-` corner.
2. **Choices**: `RadioGroup` reset; `Radio` target; `Switch` `description` and its token.
3. **`Tab`**: focus handed over when the element changes.
4. **`Select`**: `status-fg` reads `placeholder`.
5. **`Combobox`**: hidden inputs; reset; reasons; `autoHighlight` in `useActiveOption`; groups in `groups.ts`.
6. **Words**: stories, examples, JSDoc, `a11y-meta.ts`, `llms.txt`, guidance, Forms guide, changeset.
7. All five gates, an independent review of the whole diff, pull request, `vr` baselines from CI.
