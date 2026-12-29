import { colorTokens, docSection, formatOklch, kebab, THEMES } from "./data.js";
import { GRADIENT_NAMES } from "./types.js";
import { componentPages, tokenPages } from "./pages.js";
import type { ComponentPage, TokenPage } from "./pages.js";
import type {
  DocsInput,
  DocsPages,
  ExportInfo,
  GuideSource,
  HookMember,
  PatternLike,
  PatternNodeLike,
} from "./types.js";

/** One line: a line break ends a table row or a list item (D205). */
const oneLine = (v: unknown) => String(v).replace(/\s*\n\s*/g, " ");
/** A table cell value: a literal "|" would split the cell. */
const cell = (v: unknown) => oneLine(v).replace(/\|/g, "\\|");
/** One GFM table as one string, so blocks joined by blank lines never split it. */
const table = (header: string[], rows: unknown[][]) =>
  [
    `| ${header.join(" | ")} |`,
    `|${header.map(() => "---").join("|")}|`,
    ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`),
  ].join("\n");

const fence = (lang: string, code: string) => `\`\`\`${lang}\n${code.trimEnd()}\n\`\`\``;

function exportOf(input: DocsInput, name: string): ExportInfo {
  const found = input.exports.find((e) => e.name === name);
  if (!found) throw new Error(`No export "${name}" in the docs input`);
  return found;
}

function generatedDoc(input: DocsInput, name: string): string {
  const doc = input.generatedDocs[name];
  if (doc === undefined) throw new Error(`No generated doc for "${name}" in the docs input`);
  return doc;
}

/** Drops a member doc's "# Name" title (we add "## Name") and its Rules
 * section (identical in every generated doc; the page states it once). */
function memberBody(input: DocsInput, name: string): string {
  const md = generatedDoc(input, name);
  const withoutTitle = md.replace(/^# [^\n]*\n/, "");
  const rules = docSection(md, "Rules");
  const withoutRules = rules === null ? withoutTitle : withoutTitle.replace(`## Rules\n\n${rules}`, "");
  // Headings move down one level, but not a "# comment" in a code block.
  return withoutRules.replace(/^(##+) /gm, "#$1 ").trim();
}

export function componentPageMd(input: DocsInput, page: ComponentPage): string {
  const main = exportOf(input, page.members[0]);
  const rules = docSection(generatedDoc(input, page.members[0]), "Rules");
  const examples = input.examples.filter((e) => e.slug === page.slug);
  return (
    [
      `# ${page.title}`,
      main.description,
      fence("ts", `import { ${page.members.join(", ")} } from "${page.package ?? "@handamade/psi-react"}";`),
      "## Examples",
      ...examples.map((e) => `### ${e.name}\n\n${fence("tsx", e.source)}`),
      ...page.members.map((m) => `## ${m}\n\n${memberBody(input, m)}`),
      ...(page.hooks ?? []).map((h) => hookMd(input, h)),
      ...(rules ? ["## Rules", rules] : []),
    ].join("\n\n") + "\n"
  );
}

const code = (v: string) => `\`${v.replace(/\s+/g, " ")}\``;

/** D145: a hook's section on its component page, generated from the hook's
 * source by emit-manifest: what it returns, each member's signature, and the
 * fields of every options interface those members take. */
export function hookMd(input: DocsInput, name: string): string {
  const hook = input.hooks.find((h) => h.name === name);
  if (!hook) throw new Error(`No hook "${name}" in the docs input`);
  const fields = (rows: HookMember[]) =>
    table(
      ["Field", "Type", "Default", "Required", "Description"],
      rows.map((f) => [code(f.name), code(f.type), f.default ?? "—", f.required ? "yes" : "no", f.description || "—"]),
    );
  return [
    `## ${hook.name}()`,
    hook.description,
    fence("ts", `const ${hook.name.replace(/^use(.)/, (_, c: string) => c.toLowerCase())} = ${hook.name}(); // ${hook.returns}`),
    `### ${hook.returns}`,
    // A handle of functions (useToast) is a table of methods; a bag of props
    // (useFieldControl) is a table of fields.
    hook.members.every((m) => m.type.includes("=>"))
      ? table(
          ["Method", "Signature", "Description"],
          hook.members.map((m) => [code(m.name), code(m.type), m.description || "—"]),
        )
      : fields(hook.members),
    ...hook.types.flatMap((t) => [`### ${t.name}`, fields(t.fields)]),
  ].join("\n\n");
}

const ICON_IMPORT = (name: string) => fence("ts", `import { ${name} } from "@handamade/psi-react";`);

function iconPropsMd(input: DocsInput): string {
  return [
    `Every icon takes the same props, and passes any other SVG attribute (\`${input.icons.attributes ?? "SVGAttributes"}\`: \`style\`, \`strokeWidth\`, \`onClick\`, \`aria-*\`, \`data-*\`) to its \`<svg>\`.`,
    table(
      ["Prop", "Type", "Default", "Description"],
      input.icons.props.map((p) => [code(p.name), code(p.type), p.default ?? "—", p.description || "—"]),
    ),
  ].join("\n\n");
}

const ICON_A11Y =
  'Every icon renders `aria-hidden="true"`: it is decorative, and the control it sits in carries the name. ' +
  "An IconButton takes `aria-label`; a Button's or a NavItem's text names it. " +
  'An icon that stands alone and means something needs all three of `aria-hidden={false}`, `role="img"` and `aria-label`. ' +
  "An icon is drawn in `currentColor`, so it takes the colour of the text around it.";

/** D145: every icon, its keywords, and the props they share. */
export function iconsPageMd(input: DocsInput): string {
  const { names, keywords } = input.icons;
  return (
    [
      "# Icons",
      `${names.length} icons, each its own export from \`@handamade/psi-react\`, drawn on a 24-unit grid at 20px by default.`,
      ICON_IMPORT("IconMoreHorizontal, IconTrash"),
      "## Props",
      iconPropsMd(input),
      "## Accessibility",
      ICON_A11Y,
      fence(
        "tsx",
        '<IconButton aria-label="More actions" variant="ghost">\n  <IconMoreHorizontal />\n</IconButton>',
      ),
      "## Icons",
      table(
        ["Icon", "Keywords"],
        names.map((n) => [code(n), keywords[n].join(", ")]),
      ),
    ].join("\n\n") + "\n"
  );
}

/** D145: one icon's page. */
export function iconMd(input: DocsInput, name: string): string {
  const words = input.icons.keywords[name];
  if (!words) throw new Error(`No icon "${name}" in the docs input`);
  return (
    [
      `# ${name}`,
      `Icon. Keywords: ${words.join(", ")}.`,
      ICON_IMPORT(name),
      "## Props",
      iconPropsMd(input),
      "## Accessibility",
      ICON_A11Y,
      `One of ${input.icons.names.length} icons; the icons page lists them all.`,
    ].join("\n\n") + "\n"
  );
}

export function tokenPageMd(input: DocsInput, page: TokenPage): string {
  const r = input.resolved.light;
  const g = input.guidance;
  const out: string[] = [`# ${page.title} tokens`];
  switch (page.slug) {
    case "color":
      out.push(
        "Every semantic colour is an OKLCH formula over the theme's anchors, so a theme is a few inputs, not a palette. Values below are each formula resolved in the four built-in themes.",
        "`--psi-transparent` is no paint. Set a component's `-bg`, `-fg` or `-border` token to it to turn that surface, mark or line off without a literal value. Not for what must stay visible: a field's border, a menu's or a dialog's surface, a focus ring; the gates do not catch those.",
        "## Semantic colours",
        table(
          ["Token", "Formula", ...THEMES],
          colorTokens(input.resolved).map((t) => [
            `\`${t.cssVar}\``,
            `\`${t.formula}\``,
            ...THEMES.map((th) => `${t.byTheme[th].oklch} (${t.byTheme[th].hex})`),
          ]),
        ),
        "## Gradients\n\nThree, worked out from each theme's accent and page, so they follow the theme and any brand you build. Each is a class that sets the background and the text colour:",
        table(
          ["Class", "For", "Text on it", ...THEMES],
          GRADIENT_NAMES.map((name) => {
            const { class: cls, use, text } = input.resolved.light.gradients[name];
            return [
              `\`.${cls}\``, use, `\`--psi-${kebab(text)}\``,
              ...THEMES.map((th) => `${input.resolved[th].gradients[name].contrast.find((c) => c.fg === text)!.ratio}:1`),
            ];
          }),
        ),
        "The last columns are the text's contrast at the worst point of the gradient. Psi's build measures the whole way, not only the ends, and fails under 4.5:1. On `hero` and `feature`, `--psi-fg-secondary` and `--psi-fg-accent` are held to it too.",
        fence("tsx", `<Stack gap={16} className="psi-gradient-promo psi-p-32">
  <Text as="h2" size={24} weight="medium">Two months free on a yearly plan</Text>
  <Text>Switch before the end of March.</Text>
  <Stack direction="row" gap={8}>
    <Button variant="neutral">Switch to yearly</Button>
    <Button variant="outline">Compare plans</Button>
  </Stack>
</Stack>`),
        "**Use one when** a surface has to stand out from the page: the header of a landing page, one offer, a row of features. Put one promo on a page.\n\n**Do not use one** behind a form, a table, a chart or long text, on a control or a status, or to mean something. Most pages of an app need none.\n\n- On `promo`, the main button is `neutral` and a second one `outline`, `ghost` or a `Link`. An `accent` button disappears into it.\n- `Text`, `PageHeading`, `Link` and those buttons take the promo's text colour by themselves. A `Panel` or a `Card` on it needs `data-psi-theme` with the theme's name, which gives it the page's colours back.\n- In your own CSS, `--psi-gradient-promo` is the whole gradient, for `background`. `--psi-gradient-promo-from` and `-to` are its ends.\n- To choose an end for your brand, set `gradientPromoTo` in the theme's `overrides`. A theme whose own end hides the text does not build.\n- A theme file built before 0.51.0 has no gradients. Build it again.\n\n**Why they stay clean.** The usual mix of two colours goes through grey. These are mixed in OKLCH, which keeps the colour in the middle, with the second hue a neighbour of the accent's, 80 degrees away at most, so that no rainbow appears between them. `hero` fades into a page that is nearly grey, so it is mixed in OKLab, which does not turn the hue. Each is written as nine colours along the way, so every browser draws the same one: Safari puts a thin rainbow across a gradient written with `in oklch` when its hue passes red. In forced colours and in print there is no gradient.",
        "## Charts\n\nSix series, `--psi-chart-series-1` to `--psi-chart-series-6`, solved for each theme. Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and with protanopia, deuteranopia and tritanopia simulated. Psi's build fails any of its own themes that would break either rule. A theme you build fails on the first; on the second it builds, with a warning naming the closest pair.\n\n- Use the series in order, 1 to 6.\n- Never use a series to mean good, bad or warning. Use `--psi-chart-up`, `--psi-chart-down` and `--psi-chart-warning`, each with a sign or an arrow beside the colour.\n- Past six categories, group the rest as Other in `--psi-chart-muted`, or label marks directly. It clears 3:1 on the page and a Panel or Card, and is told apart from the series by position and label, not hue.\n- `--psi-chart-axis`, `--psi-chart-grid`, `--psi-chart-baseline` and `--psi-chart-surface` are for tick labels, gridlines, the zero line and the ring around a dot.\n- The 3:1 guarantee covers the page and a Panel or Card. On any other surface, check it yourself.\n- Changed in 0.45.0: `--psi-chart-muted` aliases `--psi-border-control` (was `--psi-fg-tertiary`, under 3:1 in light and acme).",
        "## Up, down, buy and sell\n\nThree tokens for each meaning, here with `up`; `down`, `buy` and `sell` are named the same way:\n\n- `--psi-data-up`: a mark, or text on the page and a Panel or Card. The charts use it.\n- `--psi-fg-up`: text anywhere, table rows and the tints below included. The utility is `.psi-fg-up`.\n- `--psi-fill-tint-up`: a wash behind text.\n\nText clears 4.5:1 on the page, on a table row at rest, hovered and selected, and on every one of the tints. Up and down, and buy and sell, stay ΔE 7 or more apart with normal vision and with three colour-vision deficiencies simulated. The tints do not, so show a sign or an arrow as well.\n\n`data-psi-direction` on any element picks other colours for up and down: `green-up` (the default), `red-up` or `blue-up`, which is blue and orange. The values above are `green-up`. Buy and sell do not change with it.\n\nChanged in 0.47.0: `--psi-chart-up` and `--psi-chart-down` alias `--psi-data-up` and `--psi-data-down` (were `--psi-fg-success` and `--psi-fg-danger`). To recolour them, override the new ones.",
      );
      break;
    case "typography":
      out.push(
        "Text styles are `--psi-text-{size}-{lineHeight}-{weight}`, shorthand `font` values. Defaults by role:",
        Object.entries(g.typographyDefaults)
          .map(([role, combo]) => `- \`${role}\`: \`--psi-text-${combo}\``)
          .join("\n"),
        "Every style also has its parts, for a library that takes them apart: add `-size`, `-line` or `-weight` to its name, as in `--psi-text-14-20-medium-size`.",
        "A name that starts with `heading`, `display`, `serif` or `mono` is in that font, and the rest are in the sans font. A page or a theme sets the fonts: see [Fonts](/docs/get-started/theming/#fonts).",
        "## Text styles",
        table(
          ["Token", "Size / line", "Weight"],
          r.typography.map((t) => [`\`--psi-text-${t.name}\``, `${t.fontSize}/${t.lineHeight}`, `${t.weight} (${t.cssWeight})`]),
        ),
      );
      break;
    case "display":
      out.push(
        "## Display styles",
        table(
          ["Name", "Min–max px", "vw", "Line height", "Weight", "Tracking"],
          r.display.map((d) => [`\`${d.name}\``, `${d.min}–${d.max}`, d.vw, d.lineHeight, `${d.weight} (${d.cssWeight})`, d.tracking]),
        ),
      );
      break;
    case "spacing":
      out.push(
        g.geometry.note,
        `Control sizes: ${g.geometry.sizes.map((s) => `\`${s}\``).join(", ")}`,
        `Scale names are pixel-true: \`--psi-space-8\` is 8px. The space scale also feeds the ${Object.entries(r.scales.scopes)
          .map(([scale, fams]) => `${scale} → ${fams.join(", ")}`)
          .join("; ")} utility families, for example \`.psi-gap-8\`.`,
        `## Space\n\n${r.scales.space.map((v) => `\`--psi-space-${v}\``).join(", ")}`,
        `## Size\n\n${r.scales.size.map((v) => `\`--psi-size-${v}\``).join(", ")}`,
        `## Radius\n\n${r.scales.radius.map((v) => `\`--psi-radius-${v}\``).join(", ")}\n\n${g.geometry.off}`,
        `### Nested corners\n\n${g.geometry.nestedCorners.rule}\n\n${table(
          ["Inner radius", "Padding", "Outer radius"],
          g.geometry.nestedCorners.pairs.map((p) => [`${p.inner}px`, `${p.padding}px`, `${p.outer}px`]),
        )}`,
        `## Focus ring\n\n${Object.entries(r.scales.focusRing)
          .map(([k, v]) => `- \`--psi-focus-ring-${kebab(k)}\`: ${v}px`)
          .join("\n")}`,
        `## Border width\n\n- \`--psi-border-width\`: ${r.scales.borderWidth}px\n\nThe width of every border Psi draws. Use it for your own: \`border: var(--psi-border-width) solid var(--psi-border-faint)\`. A theme may set it, at 1px or more.`,
        `## Disabled look\n\n- \`--psi-disabled-opacity\`: ${r.scales.disabledOpacity}\n\nHow much of a disabled control shows. Every control Psi fades reads it, and so does \`.psi-control\`; use it for your own: \`opacity: var(--psi-disabled-opacity)\`. A theme may set it, above 0 and up to 1. A control that keeps focus while it is off shows at least 0.7 of itself while it has the focus ring.`,
      );
      break;
    case "motion":
      out.push(
        "Under `prefers-reduced-motion: reduce`, every `--psi-duration-*` token resolves to `0.01ms`, so anything driven by a duration token effectively stops animating. The presets alias the durations, so they stop too. Drive transitions and animations with a preset rather than hardcoded times.",
        `## Presets\n\nA preset is a duration and an easing chosen together, named by what the motion is for. Each is two tokens, so a component's own motion tokens can point at either half. Every transition in Psi's components binds one. Pick by intent, not by speed.\n\n${Object.entries(r.scales.motion.presets)
          .map(([name, p]) => `- **${name}**: \`${p.durationToken}\` and \`${p.easeToken}\`, aliasing \`--psi-duration-${p.duration}\` and \`--psi-ease-${p.ease}\`. ${p.intent}`)
          .join("\n")}\n\nA theme's \`componentOverrides\` value for a \`*-duration\` token must be a duration token or a preset's duration, so no theme can opt out of reduced motion.\n\n${g.motion.exceptions.note}\n\n${g.motion.exceptions.list
          .map((e) => `- ${e.what}: ${e.motion}. ${e.why}`)
          .join("\n")}`,
        `## Durations\n\n${r.scales.motion.durations.map((d) => `\`--psi-duration-${d}\``).join(", ")}`,
        `## Easings\n\n${Object.entries(r.scales.motion.easings)
          .map(([k, v]) => {
            const spring = r.scales.motion.springs[k];
            return spring
              ? `- \`--psi-ease-${k}\`: a spring, stiffness ${spring.stiffness} and damping ${spring.damping}, written as a \`linear()\` curve. In a browser without \`linear()\` it is \`--psi-ease-${spring.fallback}\``
              : `- \`--psi-ease-${k}\`: \`${v}\``;
          })
          .join("\n")}`,
        `## Spring\n\n${g.motion.spring.note}\n\n- **When**: ${g.motion.spring.use}\n- **When not**: ${g.motion.spring.avoid}\n- **Turning back**: ${g.motion.spring.reverse}\n- **In a theme**: ${g.motion.spring.theme}`,
        `## Press\n\n- \`--psi-press-give\`: ${r.scales.motion.pressGive}px\n\n${g.motion.press.note}\n\n${g.motion.press.off}`,
      );
      break;
    case "layout":
      out.push(
        g.layout.note,
        ...(
          [
            ["Breakpoints", r.scales.layout.breakpoints, ""],
            ["Container", r.scales.layout.container, g.layout.container],
            ["Z-index", r.scales.layout.zIndex, ""],
          ] as const
        ).map(
          ([label, values, note]) =>
            `## ${label}\n\n${note ? `${note}\n\n` : ""}${Object.entries(values)
              .map(([k, v]) => `- \`${k}\`: ${v}`)
              .join("\n")}`,
        ),
        `## Elevation\n\nA level is a shadow on a surface and its border, never in place of the border: forced-colours mode drops shadows, and a bordered surface keeps its layer visible through the border (Tooltip has no border and relies on forced colours' own contrast). Bind a level through a component token, such as \`--psi-toast-shadow: var(--psi-shadow-overlay)\`.\n\n- **flat**: no shadow. The page, a Card at rest, a Table.\n- \`--psi-shadow-raised\`: Panel, Switch's thumb, a Card with \`hoverLift\` while it is lifted.\n- \`--psi-shadow-overlay\`: Menu, Popover, the Combobox popup, Toast, Tooltip, and anything that floats over content.\n- \`--psi-shadow-modal\`: Dialog, over \`--psi-scrim-heavy\`.\n\nAnything that floats over content is overlay, transient or not: a pinned view or an always-visible floating control is overlay. A node on a canvas is raised. An empty placeholder is flat.\n\nElevation is how high a surface looks; \`--psi-z-*\` is what paints over what. Raised pairs with \`--psi-z-sticky\` when it is sticky, overlay and modal with \`--psi-z-overlay\`, and a tooltip of your own with \`--psi-z-tooltip\` (\`Tooltip\` is in the top layer and reads none). Neither is derived from the other.\n\nOne light lights the page. \`--psi-light-x\` and \`--psi-light-y\` default to ${r.scales.elevation.light.x} and ${r.scales.elevation.light.y}: shadows fall down and a little to the right, and the top and left edges are lit. Set both on \`:root\` to move the light. A value set on an element below it does not reach the levels unless that element carries \`data-psi-theme\`. \`--psi-shadow-highlight: transparent\` on \`:root\` drops the lit edge.`,
      );
      break;
  }
  return out.join("\n\n") + "\n";
}

function uiSdkTable(input: DocsInput): string {
  return table(
    ["UI SDK token", "Psi value", "Role"],
    input.uiSdk.map.map((m) => [`\`${m.name}\``, `\`${m.value}\``, m.role ?? "size or font"]),
  );
}

function variantsTable(entries: DocsInput["guidance"]["variants"]): string {
  return table(
    ["Variant", "Intent", "Typical use"],
    entries.map((v) => [`\`${v.variant}\``, v.intent, v.typicalUse]),
  );
}

/** Turns a guide's MDX body into plain markdown. Outside fenced code:
 * `import` lines are dropped, `{componentCount}`-style fact expressions become
 * their value, and the sizes guide's two JSX tables (mapped over
 * guidance.json) become markdown tables of the same rows. */
export function guideMd(input: DocsInput, guide: GuideSource): string {
  const facts: Record<string, string> = {
    componentCount: String(input.componentCount),
    iconCount: String(input.iconCount),
    version: String(input.version),
  };
  const parts = guide.body.split(/(^```[^\n]*\n[\s\S]*?^```$)/m);
  const body = parts
    .map((part, i) => {
      if (i % 2 === 1) return part; // fenced code stays as written
      return part
        .replace(/^import [^\n]*\n/gm, "")
        .replace(/<pre tabIndex=\{0\}><code>\{`\$\{bridge\.layerLine\}\n([\s\S]*?)`\}<\/code><\/pre>/, (_, rest: string) =>
          fence("css", `${input.uiSdk.layerLine}\n${rest}`),
        )
        .replace(/<pre tabIndex=\{0\}><code>\{bridge\.tailwindLayerLine\}<\/code><\/pre>/, fence("css", input.uiSdk.tailwindLayerLine))
        .replace(/<table>(?:(?!<\/table>)[\s\S])*bridge\.map(?:(?!<\/table>)[\s\S])*<\/table>/, uiSdkTable(input))
        .replace(/<table>[\s\S]*?<\/table>/g, (html) =>
          variantsTable(html.includes("guidance.statusVariants") ? input.guidance.statusVariants : input.guidance.variants))
        .replace(/\{bridge\.leftAlone\.map\(.*?<\/code><\/>\)\}/, () => input.uiSdk.leftAlone.map((n) => `\`${n}\``).join(", "))
        .replace(/\{bridge\.uiSdkVersion\}/g, input.uiSdk.uiSdkVersion)
        .replace(/\{(componentCount|iconCount|version)\}/g, (_, k: string) => facts[k]);
    })
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `# ${guide.title}\n\n${guide.description}\n\n${body}\n`;
}

export function overviewMd(input: DocsInput): string {
  return (
    [
      "# Psi docs",
      `Psi ${input.version}: ${input.componentCount} React 19 components on OKLCH tokens, where every semantic colour is a formula rather than a swatch. Install it, theme it, and look up every component and token. Every page is also available as markdown at its URL plus \`.md\`.`,
      "- Get started: /docs/get-started/installation/",
      "- Components: /docs/components/button/",
      "- Icons: /docs/icons/",
      "- Color map: /docs/color-map/",
      "- Tokens: /docs/tokens/color/",
      "- Every page as markdown: /docs/llms.txt",
      "- MCP: https://psi.kurkin.de/mcp",
    ].join("\n\n") + "\n"
  );
}

export function tokenMd(input: DocsInput, name: string): string {
  const light = input.resolved.light.tokens[name];
  if (!light) throw new Error(`No token "${name}" in the docs input`);
  return (
    [
      `# \`--psi-${kebab(name)}\``,
      `Token \`${name}\`. Formula: \`${light.formula}\``,
      table(
        ["Theme", "OKLCH", "Hex"],
        THEMES.map((t) => {
          const v = input.resolved[t].tokens[name];
          return [t, formatOklch(v.oklch), v.hex];
        }),
      ),
    ].join("\n\n") + "\n"
  );
}

function composeTree(node: PatternNodeLike | string, indent: string): string[] {
  if (typeof node === "string") return [`${indent}- ${JSON.stringify(node)}`];
  const props = node.props && Object.keys(node.props).length > 0 ? ` ${JSON.stringify(node.props)}` : "";
  const content = node.content ? `: ${node.content}` : "";
  const notes = `${node.optional ? " (optional)" : ""}${node.when ? ` (only while \`${node.when}\`)` : ""}`;
  const lines = [`${indent}- \`${node.component}\`${props}${content}${notes}`];
  for (const [slot, children] of Object.entries(node.slots ?? {})) {
    lines.push(`${indent}  - ${slot}:`);
    for (const child of children) lines.push(...composeTree(child, `${indent}    `));
  }
  return lines;
}

/** D177: a recipe's optional nodes, in the order they render. */
function optionalParts(node: PatternNodeLike): Array<{ component: string; when: string }> {
  const own = node.optional ? [{ component: node.component, when: node.optional }] : [];
  const nested = Object.values(node.slots ?? {}).flatMap((fills) =>
    fills.flatMap((f) => (typeof f === "string" ? [] : optionalParts(f))),
  );
  return [...own, ...nested];
}

export function patternMd(p: PatternLike): string {
  const out: string[] = [`# Pattern: ${p.id}`, p.intent, `Matches: ${p.match.join("; ")}.`];
  if (p.parameters.length > 0) {
    out.push(
      "## Parameters",
      table(
        ["Key", "Ask", "Options", "Default"],
        p.parameters.map((q) => [`\`${q.key}\``, q.ask, q.options.join(", "), q.default ?? "—"]),
      ),
    );
  }
  const content = Object.entries(p.content);
  if (content.length > 0) out.push("## Content", content.map(([k, v]) => `- \`${k}\`: ${v}`).join("\n"));
  out.push("## Composition", composeTree(p.compose, "").join("\n"));
  out.push(
    "## Status",
    p.blocked
      ? `Blocked. Gaps: ${p.gaps.join("; ")}`
      : p.gaps.length > 0
        ? `Gaps: ${p.gaps.join("; ")}`
        : "Ready.",
  );
  if (p.preset) {
    out.push("## Preset");
    if (p.authored) {
      out.push(
        "A tested module: paste it whole, as its own file, and pass it data. The composition above shows each part once; the module repeats parts for your data, moves focus and speaks the results.",
      );
    }
    out.push(fence("tsx", p.preset));
  }
  if (p.presetWithOptional) {
    out.push(
      "## Preset with every optional part",
      "Keep only the parts you need:",
      optionalParts(p.compose)
        .map((o) => `- \`${o.component}\`: ${o.when}`)
        .join("\n"),
      fence("tsx", p.presetWithOptional),
    );
  }
  return out.join("\n\n") + "\n";
}

const isScalar = (v: unknown): v is string | number | boolean => ["string", "number", "boolean"].includes(typeof v);

function topicList(v: unknown, indent: string): string {
  if (Array.isArray(v)) {
    if (v.length === 0) return `${indent}- (none)`;
    return v.map((x) => (isScalar(x) ? `${indent}- ${oneLine(x)}` : `${indent}-\n${topicList(x, `${indent}  `)}`)).join("\n");
  }
  if (v !== null && typeof v === "object") {
    return Object.entries(v)
      .map(([k, x]) => (isScalar(x) ? `${indent}- **${k}**: ${oneLine(x)}` : `${indent}- **${k}**:\n${topicList(x, `${indent}  `)}`))
      .join("\n");
  }
  return `${indent}- ${isScalar(v) ? v : "(none)"}`;
}

export function topicMd(name: string, content: unknown): string {
  return `# Topic: ${name}\n\n${isScalar(content) ? content : topicList(content, "")}\n`;
}

export function buildDocsPages(
  input: DocsInput,
  extra: { patterns: PatternLike[]; topics: Record<string, unknown> },
): DocsPages {
  return {
    overview: overviewMd(input),
    components: Object.fromEntries(
      componentPages.map((p) => [
        p.slug,
        { title: p.title, members: p.members, hooks: p.hooks ?? [], markdown: componentPageMd(input, p) },
      ]),
    ),
    types: Object.fromEntries(input.types.map((t) => [t.name, { aliases: t.aliases, markdown: t.doc }])),
    tokenPages: Object.fromEntries(
      tokenPages.map((p) => [p.slug, { title: `${p.title} tokens`, markdown: tokenPageMd(input, p) }]),
    ),
    guides: Object.fromEntries(
      input.guides.map((g) => [g.id, { title: g.title, description: g.description, markdown: guideMd(input, g) }]),
    ),
    tokens: Object.fromEntries(Object.keys(input.resolved.light.tokens).map((n) => [n, tokenMd(input, n)])),
    patterns: Object.fromEntries(extra.patterns.map((p) => [p.id, patternMd(p)])),
    topics: Object.fromEntries(Object.entries(extra.topics).map(([n, c]) => [n, topicMd(n, c)])),
    icons: {
      all: iconsPageMd(input),
      byName: Object.fromEntries(input.icons.names.map((n) => [n, iconMd(input, n)])),
    },
  };
}
