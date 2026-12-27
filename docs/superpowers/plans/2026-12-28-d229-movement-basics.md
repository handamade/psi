# Plan: movement basics (D229)

Spec: `docs/superpowers/specs/2026-12-28-d229-movement-basics-design.md`. Each step starts with its failing test.

1. **Spring** (`packages/tokens/src/scales/spring.ts`): `springPosition`, `springToLinear`. Test: overshoot, settle time, ends, error against the closed form.
2. **Tokens**: `easings.spring`, preset `settle`, `pressGive`; `base.css` fallback and `@supports`; reduced motion; resolved JSON, DTCG, guidance; the gate; stylelint's global names.
3. **Press helper** (`packages/react/src/internal/press/`): `startPress`, `press.module.css`. Test: size, cap, edge strip, *Space*, off at 0px.
4. **Use it** in `Button`, `IconButton`, `Chip`, `Card`; `ButtonGroup` sets the give to 0px on its buttons.
5. **Switch**: `translate`, stretch, right to left.
6. **Browser specs** for press and switch, then a measurement on 500 buttons.
7. **Docs**: motion pages, `llms.txt`, READMEs, JSDoc notes, the Storybook motion page, changeset.
8. Page to play with, pictures, five gates, review, pull request.
