# D232 plan: messages that stack, and leave

Spec: `docs/superpowers/specs/2026-12-28-d232-messages-stack-design.md`. Test first, in this order.

1. `Toast/stack.ts`: runs, folding, places, movement from the drawn place, the leaving copy. `useToastStack.ts` ties it to `ToastRegion`; `Toast` reports that it goes.
2. `toast.module.css`: the order, the pile, the space between, in and out.
3. `ToastProvider`: what may be covered (`expanded`, the last `show()`), who opens it (pointer, keyboard, F8, a tap).
4. `useSpokenToasts` and `useTallStack`: leave the copies out; measure the layout, not what is drawn.
5. Story `Stack`, `toast-stack.interaction.spec.ts`, unit tests; the two specs that name the old order.
6. Docs: JSDoc with "Changed in 0.51.0", `llms.txt`, changeset with upgrade notes, D232 in `CLAUDE.md`.
7. Gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`, then `test:e2e` for the specs touched.
