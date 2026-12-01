# Dialog outside-close: a real-browser interaction spec

Date: 2026-12-01. Test-only: no changeset, no decision number.

**Why.** D149 (`docs/superpowers/specs/2026-11-29-d149-dialog-outside-close-design.md`)
made `Dialog` report closes it did not make — `onClose("form" | "external")` —
handle Escape on `keydown` (and on `<body>` for the topmost open modal), and
re-sync to `open` afterwards. Every check of that behaviour ran in jsdom,
against a stand-in for `<dialog>` whose `close` event timing and form
submission were written by hand. The close-watcher rule that made a second
Escape force-close a dialog does not exist in jsdom at all. The Dialog
hardening decision that follows will lean on this spec to prove its fixes in
a real browser, so it lands first.

**Harness.** No existing story can drive these cases: every `Dialog` story
passes `onClose={() => {}}` and none records a reason. One new story,
`Components/Dialog/OutsideCloseHarness`, renders a `closeOnEscape` checkbox, an
"Open dialog" button and an `<output>` that lists every reason `onClose`
received. Its consumer **ignores** `onClose` (so `open` stays `true`, which is
the re-sync case), and offers two exits Psi makes itself: a footer **Close**
(`open` → `false`) and **Remove** (unmount while open). The body holds a
`<form method="dialog">` with a `Confirm` submit carrying `value="confirmed"`.
Closed by default, so its VR snapshot is the controls alone; that one new
baseline (light + ember) comes from CI's `vr-baselines` artifact.

**Spec.** `apps/storybook/vr/dialog-outside-close.interaction.spec.ts`, set up
like `dialog-focus.interaction.spec.ts` (no screenshots, `@interaction` tag,
story by iframe URL). Cases:

1. Escape with focus inside → reasons `esc`, dialog still open.
2. Escape with focus on `<body>` (focused element blurred) → `esc`.
3. `closeOnEscape` off: two Escapes inside and two on `<body>` → no reason and
   the native element is still open (a force-close would show as `external`).
4. `Confirm` submit → `form`; `returnValue` is `confirmed`.
5. `dialog.close()` from code → `external`.
6. After 4 and 5 the dialog is open again and `body.style.overflow` is
   `hidden`.
7. Footer Close (`open` → `false`) → no reason, after the `close` task ran.
8. Footer Remove (unmount while open) → no reason, after the `close` task ran.

A case that fails in Chromium is a finding: mark it `test.fixme` with a
comment and report it; do not change `Dialog`.

**Gates.** `pnpm build && node tools/check-docs-drift.mjs && pnpm test &&
pnpm lint && pnpm --dir apps/site build && pnpm test:site`, plus the new spec
locally with `pnpm exec playwright test -c apps/storybook/vr
dialog-outside-close`. Never `pnpm vr` locally.
