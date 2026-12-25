# Visual regression (Playwright over built Storybook)

Screenshots every Storybook story against the built `storybook-static/` output and
diffs against committed baselines. Part of hardening cycle WS2 (D41).

## Coverage (D41 matrix)

Driven by `apps/storybook/storybook-static/index.json` (built by `pnpm build`):

- Every `type === "story"` entry is captured in the **light** and **ember** themes.
- Token-docs pages (story titles under `Tokens and Assets/*`, matched via
  `title.toLowerCase().includes("tokens")`) are additionally captured in **dark**
  and **acme**, for full 4-theme coverage of the token specimen pages.

This yields one `expect(page).toHaveScreenshot()` per (story, theme) pair, named
`${storyId}--${theme}.png`.

## Running

```sh
pnpm build   # required first: generates apps/storybook/storybook-static/
pnpm vr      # runs Playwright against the built Storybook, diffs against baselines
```

`pnpm vr` serves `storybook-static/` via `serve`, pinned in `apps/storybook/package.json`, and exits non-zero
on any visual diff (`maxDiffPixels: 0`, per-pixel `threshold: 0.02`).

The port is 6208 in CI. Anywhere else it comes from the checkout's path
(`tools/lib/gate-ports.mjs`, shared with `pnpm test:site`), so several git
worktrees can run the browser gates at once, each against its own build. A gate
never reuses a server that is already running: `http://localhost:<port> is
already used` means another run in this checkout is going, or one left its server
behind. Do not set `CI=1` locally: it puts every worktree back on the same port.

In CI, a pull request whose diff touches only paths no build reads (`docs/`,
`.changeset/`, `tools/generation-eval/`, root markdown) skips `vr`; every other
diff and every push to `main` runs it in full (D167, `tools/lib/ci-scope.mjs`).
`stories.spec.ts` runs its tests in parallel across the four workers; before
D167 the whole file ran in one of them.

CI splits the run across four runners (D168): each `vr <i>/4` job builds,
installs Chromium and runs `pnpm vr --shard=<i>/4`, about 365 tests apiece.
The shards render on the same image with the same config, so the baselines
and the budget below are unchanged. To reproduce one shard's failure locally,
pass the same flag: `pnpm vr --shard=2/4 --update-snapshots=none`.

### The behaviour specs in Firefox and WebKit (D218)

The `*.interaction.spec.ts` files look at behaviour, not at pictures, and run in
three browsers. `pnpm vr` and `pnpm test:e2e` run them in Chromium, and:

```sh
pnpm exec playwright install firefox webkit     # once
pnpm test:browsers                              # both
pnpm test:browsers --project=webkit popover     # one browser, one file
```

It ends with how many specs ran and how many did not in each browser, with the
reason of each. A skip without a reason fails the run. `engines.ts` has the ways
to say one, each the first line of a spec:

- `chromiumOnly(reason)` and `notIn(["webkit"], reason)` skip it: Playwright has
  the tool in Chromium only, or the browser does not have the thing.
- `knownFault(["webkit"], reason)` runs it and expects it to fail. It is for a
  fault that is written down and not fixed yet. Once the fault is fixed the run
  fails until the line is removed.

In CI they are the jobs `firefox` and `webkit`, three parts of each, beside `vr`.
A spec that fails there runs once more, and the report names each that came out
right only then. The sweeps, three specs that look at every story, carry the tag
`@sweep`. A pull request leaves them out (`PSI_SWEEPS=skip`); on `main` the job
`sweeps` runs them alone (`--grep @sweep`). A newer push to `main` stops a run
that is not done, so look at the last one before a release. Nothing else does.

Firefox and WebKit call the network idle before Storybook has drawn the story. So
in this run `page.goto` waits for that too: `tsconfig.browsers.json` gives the
specs `story-test.ts` for `@playwright/test`. A spec needs to do nothing.

**Playwright's WebKit is not Safari.** It is the same engine built for Linux, or
for this Mac, without Safari around it. It differs where the system decides:

- **A mouse press.** Safari on a Mac does not focus a button, a link, a checkbox
  or a radio that is pressed. WebKit on Linux does. The Mac build does as Safari.
- **Tab.** Safari on a Mac goes past buttons and links unless the reader has
  turned that on in its settings. WebKit on Linux stops at them.
- **The wheel** over a box with `pointer-events: none` scrolls it on a Mac, and
  nothing in WebKit on Linux.
- **Everything of a phone**: the keyboard on the screen, the bars that come and
  go, touch.

Playwright's Firefox is Firefox, but **its keys** are not a person's: they act before
React has drawn what the `keydown` changed (`KEYS_IN_FIREFOX` in `engines.ts`).

So a run of `--project=webkit` on a Mac fails about 60 specs that pass in CI.
Trust CI for those, and look at focus after a press in Safari itself.

### Why absolute maxDiffPixels and a strict threshold (HAN-20)

Two masking layers let real regressions through the old config
(`maxDiffPixelRatio: 0.001`, default `threshold: 0.2`):

- **Per-pixel threshold** was the dominant mask: the ember `fgOnAccent` AAA fix
  (#25211c → #0c0805 — every accent-button label in ember) registered **zero**
  differing pixels at threshold 0.2, and still zero at 0.1. Dark-on-dark or
  small-hue shifts — exactly the class field reports catch by eye — are
  invisible to the default. At 0.02 that change measures 54–439 diff px per
  affected story.
- **Ratio** scaled the allowance with screenshot area (~800+ px on a full-page
  shot), so tooltip-sized diffs could never reach 0.1% of the page.

Same-environment re-renders are deterministic: measured 0 diff pixels across
all stories at threshold 0. The cost of the strict config: when the CI runner
image updates its font stack, expect a mass baseline refresh (the documented
workflow below) rather than silent absorption — that trade is deliberate. Every
CI job is pinned to `ubuntu-24.04` for this reason (D112): when `ubuntu-latest`
moved to 26.04, 4 icon renders failed on a day nothing in the repo had changed.
Moving the image is its own PR, with the label and the baselines together.

### Why the budget is 0 (D89)

HAN-20 set `maxDiffPixels: 48`, between the noise floor (0) and the smallest
signal it had measured (54 px, the ember label fix). A smaller signal turned
up: D81 redrew the `Select` chevron, raising its contrast from 1.71:1 to
8.48:1 in ember (2.06 → 4.92 in light). That measures **7–10 px per chevron**
at threshold 0.02, so every baseline holding a `Select` kept the old, faint
chevron and `vr` stayed green. A CI run at budget 0 failed exactly those 18
screenshots and passed the other 506 at 0 diff pixels: there is no noise for a
budget to absorb, and any non-zero budget only sets the size of change that
goes unseen. Spec: `docs/superpowers/specs/2026-10-01-vr-budget-design.md`.

If a screenshot ever fails with no source change behind it, that is the first
measured noise: record its pixel count and story before touching the budget.

### Why `serve.json` exists

`serve`'s default `cleanUrls` behavior 301-redirects `/iframe.html?...` to `/iframe`
and drops the query string in that redirect, so every story would load with no
`id`/`theme` selected (Storybook's "No Preview" screen) and every screenshot would
be an identical blank placeholder. `serve.json` (`{"cleanUrls": false}`), passed via
`-c ../vr/serve.json` in the webServer command, disables that rewrite so `id` and
`globals` reach the Storybook preview app.

## Baselines are Linux-rendered

The committed baselines in `stories.spec.ts-snapshots/` are the CI (Linux) render —
that's the source of truth Playwright's Linux screenshot engine expects. Locally
generated baselines on macOS will differ slightly in font rendering/anti-aliasing
and are **not** what should be committed long-term (Task 11 regenerates them from
CI and that replacement is authoritative).

To refresh baselines after an intentional visual change:

1. Push the change; let the `vr` CI jobs run and fail on the diff.
2. Download the `vr-baselines` artifact from the failed CI run
   (`gh run download <run-id> -n vr-baselines`). Each failing shard uploads
   `vr-baselines-<n>`, and the `ci` job merges them into `vr-baselines`
   (D168). If that merge did not run, take the shards' artifacts instead:
   `gh run download <run-id> -p 'vr-baselines-*'` puts each in its own folder,
   with the same layout inside.
3. CI's renders are the `test-results/stories-<story>-<theme>/<story>--<theme>-actual.png`
   files in it — the artifact's `vr/stories.spec.ts-snapshots/` folder is only the
   committed baselines coming back. Copy each `-actual.png` over
   `stories.spec.ts-snapshots/<story>--<theme>-linux.png`.
4. Commit the updated baselines alongside the change that caused the diff.

Do not hand-generate baselines on a non-Linux machine and commit them as the final
answer — use `pnpm vr --update-snapshots` locally only to sanity-check that a story
renders as expected, then let CI produce the real baseline.

### A Linux container is faithful for component stories, not for the token pages

Measured 2026-08-06 in a Linux dev container (Chromium 1194 against CI's 1228),
running the committed baselines with `--update-snapshots=none`:

- **All 188 component-story baselines matched**, across light and ember.
- **16 did not**: `color-tokens`, `layout`, `motion` and `typography`
  specimens, each in all four themes. The diffs include *height* changes
  (1320 → 1315px, 855 → 850px), i.e. font metrics rather than colour.

CI is green on these same baselines, so the committed files are right and the
container's rendering is what differs. The practical rule:

> Generating **missing component-story** baselines locally on Linux is safe —
> `--update-snapshots=missing` writes only absent files and cannot touch the 16.
> Never regenerate the token specimen pages outside CI, and never run a bare
> `--update-snapshots` (which would rewrite them with local renders).

#### The container may not have the Chromium this Playwright pins

Measured 2026-08-07: `pnpm vr` aborted every test with

```
browserType.launch: Executable doesn't exist at
  /opt/pw-browsers/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell
```

while `/opt/pw-browsers` held only build **1194**. This is not a diff and not a
regression — nothing rendered at all. Read the count: a run where *every* test
fails is an environment fault, not a visual one.

Set `PSI_VR_CHROMIUM` to the Chromium that is actually present and the config
uses it as `executablePath`:

```sh
PSI_VR_CHROMIUM=/opt/pw-browsers/chromium-1194/chrome-linux/chrome pnpm vr --update-snapshots=none
```

The variable is unset in CI, so CI's render is untouched. Do **not** run
`playwright install` to fetch the pinned build.

Note `--update-snapshots=missing` reports the files it writes as *failures* on
that run (Playwright fails a test when it has to create the snapshot). Re-run
with `=none` to confirm: the count should drop to the 16 below.

#### Downloading CI's baselines may be blocked

The documented path — pull the `vr-baselines` artifact from the failed CI run —
needs `api.github.com`, which the agent proxy refuses with
`CONNECT tunnel failed, response 403`. When that happens, generating **missing
component-story** baselines locally is the fallback, per the rule above. Do not
route around the proxy.

Always run `--update-snapshots=none` **first** and read the failure *count*, not
just the tail of the output. An earlier session reported "188/188 existing
baselines passed" from the tail alone; it was 188 of 204, and the 16 divergences
were already there, scrolled off the top.

### Expect `pnpm vr` to fail on macOS

Playwright's default snapshot names are platform-suffixed (`...--light-linux.png`
vs `...--light-darwin.png`), so with linux baselines committed a local macOS run
finds no `-darwin` baselines and fails every test as "snapshot doesn't exist" —
that inversion is normal and not a regression. Worse, Playwright's default update
mode (`missing`) will silently WRITE 152 `-darwin.png` files into the snapshot dir
on such a run. Use `pnpm vr --update-snapshots=none` for local sanity checks, and
never commit `-darwin.png` files. CI (linux) is the only place `pnpm vr` is
expected to pass against the committed baselines.
