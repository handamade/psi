# Border-width token (D157) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One token, `--psi-border-width`, that Psi's own CSS and a consumer's CSS both bind, changeable by a theme at 1px or more.

**Architecture:** The token is a scale value in `base.css`, like the focus ring. Component CSS binds it directly, arithmetic included. The theme gate holds an override at a px length of 1 or more, and a lint rule keeps new literals out.

**Tech Stack:** TypeScript token build, CSS Modules, stylelint plugin, vitest, Playwright.

Spec: `docs/superpowers/specs/2026-12-02-d157-border-width-design.md`.

## Global Constraints

- Node 24: `source ~/.nvm/nvm.sh && nvm use`.
- At the default `1px` nothing renders differently. No `vr` baseline moves. If CI shows one, stop and show the user.
- Never run the `vr` screenshots locally; `@interaction` specs are fine (`pnpm test:e2e`).
- Nothing in the repo names the request register, an id from it, or a consumer.
- `.psi-sr-only`, `SkipLink`'s hidden state, `Checkbox`'s marks, `Tabs`' 2px bar, `NavTree`, `Switch`, `Select`'s chevron, the `- 1px` in `@position-try` and `--promo-*` lines stay literal.

---

### Task 1: The token and its artifacts

**Files:**
- Create: `packages/tokens/src/scales/border.ts`
- Modify: `packages/tokens/scripts/{emit-utilities,emit-json,emit-dtcg}.ts`
- Test: `packages/tokens/__tests__/{scales,emit-json,emit-dtcg}.test.ts`

**Produces:** `borderWidth: 1`; `--psi-border-width: 1px` in `base.css`; `scales.borderWidth: 1` in `resolved/*.json`; `dimension.borderWidth` in DTCG.

- [ ] Failing tests: `expect(emitScaleVarsCSS()).toContain("--psi-border-width: 1px;")`; `expect(json.scales.borderWidth).toBe(1)`; `expect(parsed.dimension.borderWidth).toEqual({ $type: "dimension", $value: "1px" })`.
- [ ] Implement:

```ts
// scales/border.ts
export const borderWidth = 1;
// emit-utilities.ts, after the focus ring
lines.push(`    --psi-border-width: ${borderWidth}px;`);
// emit-json.ts, after focusRing
borderWidth,
// emit-dtcg.ts, after focusRing
borderWidth: { $type: "dimension", $value: `${borderWidth}px` },
```

- [ ] `pnpm vitest run packages/tokens` passes; commit.

### Task 2: The theme gate and the navbar alias

**Files:**
- Modify: `packages/tokens/src/scope-gate.ts`, `src/theme/gate.ts`, `src/components/navbar.ts`, `src/components/app-shell.ts` (comment)
- Test: `packages/tokens/__tests__/{scope-gate,component-scope,app-shell-tokens}.test.ts`

- [ ] Failing tests: an override `border-width` of `1px`, `1.5px`, `2px` gives `[]`; `0`, `0px`, `0.5px`, `thin`, `0.125rem`, `calc(1px + 1px)` give one violation of group `border-width`; `gateTheme` names `--psi-border-width is 0`; `overrideDependents({ "border-width": "2px" }, …)["navbar-border-width"]` is `var(--psi-border-width)`; `checkScopes(componentVars, lightTheme)` is `[]` with the alias in place.
- [ ] Implement:

```ts
const SCALE_RE = /^--psi-(?:(?:space|size|radius|text|font|duration|ease|motion|z)-|border-width$)/;

function borderWidthViolation(fullKey: string, value: string): ScopeViolation[] {
  if (fullKey !== "border-width") return [];
  const m = /^(\d*\.?\d+)px$/.exec(value.trim());
  if (m !== null && Number(m[1]) >= 1) return [];
  return [{ component: "border", key: "width", group: "border-width", token: value, scopes: ["a px length of 1 or more"] }];
}
```

  It is called first in `checkOverrideScopes`' loop. `gate.ts` gets a branch for the group. `navbarVars["border-width"]` becomes `var(--psi-border-width)`.
- [ ] Token tests pass; commit.

### Task 3: The lint rule

**Files:**
- Modify: `tools/stylelint-plugin-psi-tokens.mjs`, `.stylelintrc.json`
- Test: create `packages/tokens/__tests__/stylelint-border-width.test.ts`

- [ ] Failing tests: refuse `border: 1px solid …`, `border-inline-start: 1px solid …`, `border-width: 0 2px 2px 0`, `border-top-width: thin`; allow `var(--psi-border-width) solid …`, a component's own width token, `0`, `none`, `border-radius: 1px`, and any file that is not a `.module.css`; `psi/component-tokens-only` allows `--psi-border-width` and still refuses `--psi-border-faint`.
- [ ] Implement:

```js
const ALLOWED_GLOBAL = /^--psi-(?:(?:space|size|radius|text|font|duration|ease|motion|z|focus-ring)-|border-width$)/;
const BORDER_WIDTH_PROPS = /^border(-(top|right|bottom|left|(block|inline)(-(start|end))?))?(-width)?$/;
const literalWidth = (value) =>
  /(?<![\w.-])(thin|medium|thick)(?![\w-])/.test(value) ||
  [...value.matchAll(/(?<![\w.#-])(\d*\.?\d+)/g)].some((m) => Number(m[1]) !== 0);
```

  `literalWidth` reads the value after `var(…)` is removed.
- [ ] Run `pnpm lint:css`: it must list the 25 lines and `checkbox.module.css:55`. This is the red state for Task 4.

### Task 4: Psi's CSS moves

**Files:**
- Modify: the 17 CSS Modules, `packages/tokens/scripts/emit-utilities.ts` (`.psi-control`), `apps/site/src/styles/*.css`
- Test: `packages/tokens/__tests__/emit-css.test.ts`, `packages/react/src/Table/table-css.test.ts`; create `apps/storybook/vr/border-width.interaction.spec.ts`

- [ ] Write the interaction spec first and see it fail at 2px.
- [ ] `1px solid var(--psi-` becomes `var(--psi-border-width) solid var(--psi-` in the modules and the site's CSS.
- [ ] The arithmetic:

```css
/* table */     --_psi-table-corner: calc(var(--psi-table-radius) - var(--psi-border-width));
/* tabs */      bottom: calc(-1 * var(--psi-border-width));  inset-inline-start: calc(-1 * var(--psi-border-width));
/* combobox */  calc(var(--psi-combobox-32-height) - 2 * var(--psi-border-width))
                block-size: calc(24px - 2 * var(--psi-border-width));
                calc((var(--psi-combobox-32-height) - 2 * var(--psi-border-width) - 24px) / 2)
/* chrome */    calc(4 * var(--psi-space-4) + 2 * var(--psi-border-width))
/* segmented */ box-shadow: inset 0 0 0 var(--psi-border-width) var(--psi-segmented-selected-ring);
```

- [ ] `checkbox.module.css:55` keeps its literal with `/* stylelint-disable-next-line psi/border-width -- the check mark is a drawing, not a border */`.
- [ ] `pnpm build`, `pnpm lint`, `pnpm vitest run`, the new spec; compare the built CSS with the pre-change build after substituting `1px`; commit.

### Task 5: Docs, changeset, CLAUDE.md

**Files:**
- Modify: `packages/docs/src/{types,pages,markdown}.ts`, `apps/site/src/pages/docs/tokens/[group].astro`, `packages/docs/guides/{own-controls,theming}.mdx`, `packages/tokens/llms.txt`, `packages/react/llms.txt`, `packages/tokens/src/guidance.ts`, `packages/react/src/AppShell/{AppShell.tsx,AppShell.stories.tsx}`, `CLAUDE.md`
- Create: `.changeset/d157-border-width.md`

- [ ] `pages.ts`: `covers` of `spacing` gains `"scales.borderWidth"`. Both renderers get a "Border width" section after "Focus ring".
- [ ] Prose as listed in the spec's Docs section; `CLAUDE.md` says D1–D157.
- [ ] Commit.

### Task 6: Gates and the PR

- [ ] `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`, and `pnpm test:e2e`.
- [ ] Re-check that D157 is free. Push, open one PR, `gh pr merge <n> --auto --squash`, read it back with `gh pr view <n> --json autoMergeRequest`.
