---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Easier upgrades for apps (D202). `npx psi-theme check my-theme.css` says whether a theme file you built is up to date with the installed version. It names each color the file lacks and the command that builds the theme again, and exits with an error, so you can run it in your own checks. `checkThemeCss` in `@handamade/psi-tokens/theme` is the same check as a function. It covers every color a later release adds.

A toast raised in the step that opens a dialog stands in one live region, not two, when the app moves its `ToastRegion` into that dialog. `InlineAlert` and `Banner` have a hook on their action, `data-psi-message-action`, and `Toast` has `data-psi-toast-body` and `data-psi-toast-action`.

**Upgrade notes:**

- Themes: if you build your own, build them again with this version, then run `npx psi-theme check <file.css>`. A file built with an earlier version can lack colors, and a dark theme then shows light-theme ink that is hard to read.
- `psi-theme`: it now runs when npm installed it. Through npm's link it did nothing and exited 0, so a build script that relied on it can start to write files, or to fail on a theme the contrast gate refuses.
- `InlineAlert`, `Banner`: the box around the action has the attribute `data-psi-message-action`.
- `Toast`: the message has the attribute `data-psi-toast-body` and the box around the action `data-psi-toast-action`.
- `ToastRegion`: without a `PsiProvider`, a toast that is in the topmost dialog 100ms after it was raised, because the app moved the region there, is no longer also written into Psi's hidden live region. A `PsiProvider` says each toast once, with nothing moved.
- `Tag`, `StatusTag`, `MenuItem`: when no loaded theme sets `--psi-fg-success-on-tint`, `-warning-`, `-danger-` or `-accent-on-tint`, or `--psi-fill-tint-neutral`, a subtle tag and a danger item take the color they had before those existed. They took the page's text color, or no background. In `components.css` those values are now written `var(--psi-fg-danger-on-tint, var(--psi-fg-danger))`.
