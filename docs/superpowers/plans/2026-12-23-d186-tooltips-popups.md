# Plan: tooltips and popups (D186)

Spec: `docs/superpowers/specs/2026-12-23-d186-tooltips-popups-design.md`.

Each step is test first; run only the files it touches.

1. **One fit rule.** `internal/popup/popup.module.css`; Menu and Combobox take
   its class and set `--_psi-popup-chrome`. Update `border-width.interaction.spec.ts`,
   which reads the old private name.
2. **Escape.** `internal/popup/useEscapeToDismiss.ts`: capture phase, prevents
   and marks the key, composition; `Combobox` acts on a marked one.
3. **Sides in the fallback.** `internal/popup/placeBeside.ts`, a pure function
   (centre, flip, slide, cap), and `usePopupPlacement` calling it for a side.
4. **Tooltip.** The bubble as its own component on the two hooks; ARIA merge;
   `start` and `end`; `--psi-tooltip-max-width`.
5. **PointTooltip.** `useEscapeToDismiss`; `ResizeObserver`.
6. **Browser tests.** `tooltip.interaction.spec.ts`: clipping, flipping, sliding,
   hover bridge after a flip, Escape in a dialog for both tooltips, right to
   left, keyboard only, a menu's trigger, resize. `below-anchor-floor.ts` and one
   test each for Menu, Combobox and Tooltip. Stories for the pictures.
7. **Docs.** JSDoc with `Changed in 0.47.0`, `a11y-meta`, `llms.txt`, guidance,
   the plot example, a changeset with upgrade notes.
8. **The five gates**, once:

   ```bash
   pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
   ```

   and `pnpm test:e2e`.
9. Independent review, fixes, recheck D186, pull request without auto-merge,
   `vr` baselines from CI's render.
