# Easier upgrades for apps (D202)

Date: 2026-12-24. Status: **Implemented** on branch `claude/d202-consumer-upkeep-0fbe67`.

Three small requests from an app that upgraded Psi and builds its own themes. The owner approved the scope. D202 was
checked free on `main` and every remote branch at spec time.

## What was there

1. **A theme file built with an older Psi lacks the colors a newer one adds, and nothing said so.** 0.46.0 added three
   (D173), 0.47.0 added eight and the market presets (D194, D197). No build, type or test fails in the app.
2. **`psi-theme` did nothing when run through a link.** npm installs a command as a symlink. The file compared its own
   real path with the link's, decided it had been imported, and exited 0 without a word. pnpm writes a script that
   names the real path, which is why nobody saw it. A check inside that command would have passed every time.
3. **A toast raised in the commit that opens a dialog stood in two live regions** when the app moves the region into
   that dialog itself: once in the region, and for a second in Psi's hidden copy. Psi looked where the region was when
   the message arrived, and wrote its copy 100 ms later without looking again.
4. **The action of an `InlineAlert` or a `Banner` had no hook.** The message beside it has had
   `data-psi-message-body` since D176. A `Toast` had neither: only its root and its X.

### What a missing color looks like

Measured in Chromium: a subtle tag's label on its tint, with the D173, D194 and D197 colors taken out of the theme.

| Theme | Psi's `light.css` | Label | Contrast |
| --- | --- | --- | --- |
| `dark`, up to date | loaded | its own color | 6.7 to 7.6 |
| `dark`, out of date | loaded, or the theme sits inside a light page | **the light theme's** | **2.0 to 2.2** |
| `acme` (light), out of date | loaded | the light theme's | 5.0 to 5.8 |
| any, out of date | not loaded | the page's text color, not the status color | 9.7 or more |

`psi-theme check` was also run on theme files built by the code of 0.30.0, 0.45.0, 0.46.0 and 0.47.0: 35, 23, 20 and 0
colors missing.

## Decisions

### D202: an app can ask whether its theme is up to date

#### 1. `psi-theme check`

```bash
npx psi-theme check acme-portal.css
```

- **It reads finished files,** one or more, and needs no definition. It exits 0 when every theme in them is up to date,
  1 when one lacks something, and 2 when a file cannot be read or holds no Psi theme. So a wrong path cannot pass.
- **It names what is missing,** says what that does to the page, and gives the command that fixes it. The command leaves
  the output file to the reader: the file checked can hold more than the theme, and `--out` replaces it whole.
- **The same check is a function,** `checkThemeCss(css)` in `@handamade/psi-tokens/theme`, for an app's own tests. It
  returns one `{ theme, missing }` for each theme it finds.
- **There is no list to keep.** What a theme needs is what the installed version writes for a theme with nothing optional
  in it, worked out when the check runs. A color added in a later release is covered the day it is added.

**What counts as required:** every semantic color, and the private names that hold the market presets' colors
(`--_psi-green-up-…`, `--_psi-blue-up-…`). A theme built from any definition has them all, because a definition is
merged over Psi's light or dark theme first.

**What is optional, and never fails:** `fonts`, `componentOverrides`, and the names of the palette. A palette is the
app's own: `acme` has no `--psi-palette-sapphire`.

**What counts as a theme:** a rule for `[data-psi-theme="…"]`, or for `:root`, that sets both `--psi-bg-primary` and
`--psi-fg-primary`. Every built theme does. A rule that adjusts a color or two of another theme in the same file is not
a theme, and neither is one for `.desk [data-psi-theme="dark"]`. Several rules for one theme are read together, and
the file may be minified or hold other CSS. A color set only inside a media query or another condition does not count,
since it is not there when the condition is false; a theme that stands in one whole is checked as it is. CSS that ends
inside a block is refused with exit code 2, because a theme after that point would go unseen.

**What it cannot see:** a color that is there with an older value. The upgrade notes name those changes, and building
the theme again on every upgrade is still the advice. A theme written by hand that sets only part of the colors on
purpose fails the check: it is not a file `psi-theme` wrote.

#### 2. A fallback, where one can help

- **`--psi-fg-{success,warning,danger,accent}-on-tint` fall back to `--psi-fg-{success,warning,danger,accent}`, and
  `--psi-fill-tint-neutral` to `--psi-fill-neutral2`,** in the component tokens that read them. When no loaded theme
  sets the newer color, a subtle tag and a danger menu item look as they did before 0.46.0 and 0.47.0. They used to take
  the page's text color, so a danger item looked like any other. A tag's label on the page is at 4.5:1 or more in Psi's
  four themes. On a hovered row it can be a little under, which is why those releases changed the color.
- **An app whose theme is up to date sees no change:** the fallback is read only when the color is set nowhere.
- **The contrast gate is as it was.** It reads the token definitions, which do not change. The fallback is added when the
  stylesheet is written.
- **Buy and sell get none.** No older theme has a color with that meaning, the text stays readable, and the word is there.

**The unreadable case has no fallback, and the check is the answer to it.** With `light.css` loaded the color is set, to
the light theme's value, so `var()` never reaches a fallback. Three ways round were weighed and left out:

- *Taking the newer colors out of `light.css`'s `:root` rule, or giving every themed element its own default.* Both also
  change an app that sets a few colors of its own over the light theme and relies on the rest.
- *`light-dark()` in `light.css`, giving the page's text color under a dark theme.* An app may set `color-scheme` itself
  (D116) and would lose its status colors. It also needs Chrome 123, and Psi's floor is 119.
- *A warning in development.* Neither CSS nor a script can tell an inherited color from one meant to be inherited.

#### 3. The command runs through a link

`psi-theme` compares real paths. `pnpm verify:published` now runs it the way npm installs it, from `node_modules/.bin`.

#### 4. One message, one live region

- **Psi looks again when the line is due.** If the topmost dialog now holds the toast region, the copy is not written: the
  region is a live region itself, and it is where it can be heard.
- This is the rule Psi already had for a region that is in the dialog when the message arrives. The two cases differed
  only in whether the app moved the region in the same step or a moment later.
- Under a `<PsiProvider>` nothing changes: it said each line once already.
- **Not checked with a screen reader, and a risk taken:** a region that arrives together with its text may not be read at
  all, where the copy was written into a region that was there before. That already held for a region the app moves in
  the same step. An app that wants certainty uses `<PsiProvider>`, which says each line once from a region that was
  there before it, and needs nothing moved. `ToastRegion`'s page says so.
- A region moved in after the copy was written (100 ms after the dialog opened) still stands twice for the rest of that
  second. By then the copy has been read.

#### 5. Hooks

- `data-psi-message-action` on the box around the action of `InlineAlert` and `Banner`, only when there is an action.
- `data-psi-toast-body` and `data-psi-toast-action` on a `Toast`, which had the same gap.

## Defaults taken

| Question | Default |
| --- | --- |
| A flag or a word? | `psi-theme check <file>`: a second job of the command, and a definition file cannot be called `check`, since a module path needs its extension |
| Exit code for a file with no theme | 2, not 0 |
| Is a theme for `light` or `dark` checked? | Yes. The advice is then to import Psi's own file |
| How does the MCP find it? | `search` puts the theming guide first for a question about a theme and a word such as "out of date", "older", "rebuild" or "file". The `themes` topic names the command |
| Hooks on `Toast` too? | Yes, both parts, named as the theming guide's rule says |

## Out of scope

Other announcer changes, `Dialog`, new theme features, a version stamp in the theme file, and a comparison of values.

## Verification

- Unit: the shipped themes pass; the same files without one release's colors fail and name exactly those; optional parts,
  minified files, merged rules, adjusted themes and wrong files. The command through a symlink, in a process of its own.
- Unit: every fallback stands in `components.css`, is itself a required color, and reads at 4.5:1 or more on the page of
  every shipped theme.
- In a browser (`announcer.interaction.spec.ts`): the region moved into the dialog after the message, with the text
  counted in Chromium's accessibility tree. It fails on the code before D202.
- Nothing visible changes, so no `vr` baseline does.
