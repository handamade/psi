# Plan: app frame and compact mode (D225)

Spec: `docs/superpowers/specs/2026-12-26-d225-app-frame-compact-design.md`. Each step starts with a test that fails.

1. **Tokens.** `density.ts`: the rem rule, `navbar-height`, `tabs-panel-gap`; `tabs.ts`; `emit/css.ts` keeps a theme's bar height.
2. **`Tabs`.** `tabs.module.css` reads the token.
3. **`NavBar`.** The current link; `hideLinksBelow`; stories.
4. **`AppShell`.** The two names; the padding under sticky banners.
5. **Browser specs.** `navbar`, `density`, `app-shell-page`, `tabs`.
6. **Docs.** JSDoc with "Changed in 0.50.0", App frame, Focus, Sizes and Theming guides, both `llms.txt`, `guidance.ts`, specimens, changeset.
7. **Pictures, the five gates, a review, the pull request.**
