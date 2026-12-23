# Plan: heading fonts and font tokens (D195)

Spec: `docs/superpowers/specs/2026-12-23-d195-heading-fonts-design.md`. Each step starts with its failing test.

1. **Tokens.** `scales/typography.ts` (`heading` role, nine styles), `emit-utilities.ts` (parts, `--psi-font-heading`),
   `emit-dtcg.ts`, `BrandFonts`, `generate/types.ts`. Tests: `scales`, `emit-css`, `emit-dtcg`,
   `generate-vector-validation`.
2. **Component tokens.** `title-font` on `dialog`, `inline-alert`, `banner` and `chart`; `caption-font` and the header
   fonts on `table`. Tests: the token files of each.
3. **Components.** `Text.tsx` and its CSS; `message.module.css`, set by `Banner` and `InlineAlert`; `dialog.module.css`;
   `table.module.css` (caption, row headers); `chart.module.css`; `textarea.module.css`.
4. **Browser test.** A story, `Tokens and Assets/Typography/Heading font`, and `fonts.interaction.spec.ts`.
5. **Explore page.** `scopeRoot` keeps the fifth role, unlike the other four: it is `sans` by default, and a frame in another theme needs its own `sans` there. `explore.spec.ts` checks it in every theme.
6. **Docs.** "Fonts" in `theming.mdx`; the installation guide, the typography token page (site and markdown), `llms.txt`,
   `guidance.ts`, JSDoc, `CLAUDE.md`'s decision log, a changeset.
7. The five gates:

   ```bash
   pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
   ```

8. Independent review, fixes, recheck D195, pull request, baselines from CI.
