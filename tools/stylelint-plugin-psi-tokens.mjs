import stylelint from "stylelint";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ruleName = "psi/component-tokens-only";
// border-width (D157) is named whole: the rest of --psi-border-* are colours.
// transparent (D189) is no paint, for any colour property.
// disabled-opacity (D215) is one number for every faded control, press-give (D229)
// one distance for every press.
const ALLOWED_GLOBAL = /^--psi-(?:(?:space|size|radius|text|font|duration|ease|motion|z|focus-ring)-|(?:border-width|disabled-opacity|transparent|press-give)$)/;
// componentName derived from filename: button.module.css → button; icon-button → button (declared alias)
const ALIASES = { "icon-button": "button", "field-stack": "field" };

// D161: a literal colour in component CSS is one no theme can change. The
// value is read with url(), comments and var() token names removed (a var()
// fallback is still read, so var(--x, #000) is a literal), so a token name such
// as --psi-fg-static-white or a file name is never taken for a colour. Allowed:
// transparent, currentColor, the CSS-wide keywords, and forced-colours system
// colours (CanvasText, Highlight, ...), which forced-colours rules need.
const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i;
const HEX_COLOUR = /#[0-9a-f]{3,8}\b/i;
const NAMED_COLOURS = new Set(
  ("aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown " +
    "burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan " +
    "darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid " +
    "darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro " +
    "ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki " +
    "lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow " +
    "lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine " +
    "mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise " +
    "mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab " +
    "orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru " +
    "pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown " +
    "seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan " +
    "teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen").split(" "),
);
const stripNonValues = (value) =>
  value.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/url\([^)]*\)/gi, " ").replace(/var\(\s*--[\w-]+/gi, "(");

function literalColour(value) {
  const v = stripNonValues(value);
  const fn = v.match(COLOUR_FUNCTION);
  if (fn) return fn[0];
  const hex = v.match(HEX_COLOUR);
  if (hex) return hex[0];
  for (const word of v.match(/[a-z]+(?![a-z]*\()/gi) ?? []) if (NAMED_COLOURS.has(word.toLowerCase())) return word;
  return undefined;
}

const rule = (enabled) => (root, result) => {
  if (!enabled) return;
  const file = root.source?.input.file ?? "";
  const m = file.match(/([a-z-]+)\.module\.css$/);
  if (!m) return;
  const component = ALIASES[m[1]] ?? m[1];
  const own = new RegExp(`^--psi-${component}-`);
  root.walkDecls((decl) => {
    for (const varName of decl.value.matchAll(/var\((--psi-[a-z0-9-]+)/g)) {
      const name = varName[1];
      if (!own.test(name) && !ALLOWED_GLOBAL.test(name)) {
        stylelint.utils.report({
          ruleName, result, node: decl,
          message: `${name} is not a --psi-${component}-* or scale token (psi/component-tokens-only)`,
        });
      }
    }
    if (/^(transition|animation)/.test(decl.prop) && /(^|[\s,(])\d+(\.\d+)?m?s\b/.test(decl.value)) {
      stylelint.utils.report({
        ruleName, result, node: decl,
        message: `literal duration in "${decl.prop}" — use var(--psi-duration-*) (psi/component-tokens-only)`,
      });
    }
    if (decl.prop === "z-index" && /^\d+$/.test(decl.value.trim())) {
      stylelint.utils.report({
        ruleName, result, node: decl,
        message: `literal z-index — use var(--psi-z-*) (psi/component-tokens-only)`,
      });
    }
    const colour = literalColour(decl.value);
    if (colour) {
      stylelint.utils.report({
        ruleName, result, node: decl,
        message: `literal colour "${colour}" — bind a var(--psi-*) token (psi/component-tokens-only)`,
      });
    }
  });
};
rule.ruleName = ruleName;
rule.messages = stylelint.utils.ruleMessages(ruleName, {});

const scopeRuleName = "psi/token-scopes";
const mapPath = join(dirname(fileURLToPath(import.meta.url)), "..", "packages", "tokens", "dist", "scope-map.json");

/** D46 secondary gate. The token build is the primary gate; when the map
 * has not been generated yet (fresh clone, no pnpm build), skip silently. */
const scopeRule = (enabled) => (root, result) => {
  if (!enabled || !existsSync(mapPath)) return;
  const map = JSON.parse(readFileSync(mapPath, "utf8"));
  const expand = (scopes) =>
    new Set(scopes.flatMap((s) => map.propertyGroups[s] ?? [s]));
  const lookup = (name) => {
    const bare = name.slice("--psi-".length);
    const scaleFamily = Object.keys(map.scales).find((f) => bare.startsWith(`${f}-`));
    if (scaleFamily) return map.scales[scaleFamily];
    return map.semantic[bare] ?? map.component[bare];
  };
  root.walkDecls((decl) => {
    if (decl.prop.startsWith("--")) return; // assigning to a custom prop is not a property binding
    for (const m of decl.value.matchAll(/var\((--psi-[a-z0-9-]+)/g)) {
      const scopes = lookup(m[1]);
      if (!scopes) continue; // unscoped
      if (!expand(scopes).has(decl.prop)) {
        stylelint.utils.report({
          ruleName: scopeRuleName, result, node: decl,
          message: `${m[1]} is scoped to [${scopes.join(", ")}] and may not bind "${decl.prop}" (psi/token-scopes)`,
        });
      }
    }
  });
};
scopeRule.ruleName = scopeRuleName;
scopeRule.messages = stylelint.utils.ruleMessages(scopeRuleName, {});

const focusRuleName = "psi/focus-ring";
const OUTLINE_GEOMETRY = new Set(["outline", "outline-width", "outline-offset"]);

/** D82 — one focus ring. In a component CSS Module, outline geometry comes
 * from the focus-ring scale and the ring is keyed on :focus-visible. A
 * literal is how eleven copies of the ring came to use three offsets. */
const focusRule = (enabled) => (root, result) => {
  if (!enabled) return;
  if (!/\.module\.css$/.test(root.source?.input.file ?? "")) return;
  const report = (node, message) =>
    stylelint.utils.report({ ruleName: focusRuleName, result, node, message: `${message} (psi/focus-ring)` });
  root.walkDecls(/^outline(-|$)/, (decl) => {
    const selectors = decl.parent?.type === "rule" ? decl.parent.selectors : [];
    if (!selectors.length || !selectors.every((s) => s.includes(":focus-visible"))) {
      report(decl, `"${decl.prop}" outside :focus-visible — the focus ring is keyed on :focus-visible in every selector`);
    }
    if (/^(none|hidden)\b/.test(decl.value.trim())) {
      report(decl, `"${decl.prop}: ${decl.value}" removes the focus ring`);
    } else if (OUTLINE_GEOMETRY.has(decl.prop) && /\d/.test(decl.value.replace(/var\([^()]*\)/g, ""))) {
      report(decl, `literal in "${decl.prop}" — bind var(--psi-focus-ring-width) and var(--psi-focus-ring-offset) or var(--psi-focus-ring-offset-inset)`);
    }
  });
};
focusRule.ruleName = focusRuleName;
focusRule.messages = stylelint.utils.ruleMessages(focusRuleName, {});

const motionRuleName = "psi/motion-presets";

/** D141: a transition or animation in component CSS binds a --psi-motion-*
 * preset, never the raw --psi-duration-* / --psi-ease-* scale, so a component
 * picks a motion by intent and retuning a preset retunes every user of it. The
 * stated exceptions (Skeleton's infinite pulse, D86) disable this rule on
 * their line with a reason. Custom-property declarations are not bindings: a
 * component's own motion token may alias the scale (the scope gate holds it). */
const motionRule = (enabled) => (root, result) => {
  if (!enabled) return;
  const file = root.source?.input.file ?? "";
  if (!/\.module\.css$/.test(file)) return;
  root.walkDecls((decl) => {
    if (!/^(transition|animation)/.test(decl.prop)) return;
    const raw = decl.value.match(/var\((--psi-(?:duration|ease)-[a-z0-9-]+)/);
    if (raw) {
      stylelint.utils.report({
        ruleName: motionRuleName, result, node: decl,
        message: `${raw[1]} in "${decl.prop}" — bind a --psi-motion-* preset (feedback, move, emphasis, settle), not the raw scale (psi/motion-presets, D141)`,
      });
    }
  });
};
motionRule.ruleName = motionRuleName;
motionRule.messages = stylelint.utils.ruleMessages(motionRuleName, {});

const borderRuleName = "psi/border-width";
const BORDER_WIDTH_PROP = /^border(-(top|right|bottom|left|(block|inline)(-(start|end))?))?(-width)?$/;

/** A width written out, 0 excepted: a number or a width keyword, outside var(). */
const literalWidth = (value) => {
  const rest = value.replace(/var\([^()]*\)/g, "");
  return /\b(thin|medium|thick)\b/.test(rest) || (rest.match(/\d*\.?\d+/g) ?? []).some((n) => Number(n) !== 0);
};

/** D157 — one border width. In a component CSS Module a border takes its width
 * from --psi-border-width or from the component's own token. A literal 1px
 * renders the same at the default, so no visual test sees it; it only shows
 * when a theme changes the width and one line stays behind. A mark drawn with
 * a border (Checkbox's check) disables the rule on its line with a reason.
 * A width repeated in another property (a height calc(), a box-shadow) is not
 * read; apps/storybook/vr/border-width.interaction.spec.ts covers those. */
const borderRule = (enabled) => (root, result) => {
  if (!enabled) return;
  if (!/\.module\.css$/.test(root.source?.input.file ?? "")) return;
  root.walkDecls(BORDER_WIDTH_PROP, (decl) => {
    if (!literalWidth(decl.value)) return;
    stylelint.utils.report({
      ruleName: borderRuleName, result, node: decl,
      message: `literal width in "${decl.prop}" — bind var(--psi-border-width) (psi/border-width)`,
    });
  });
};
borderRule.ruleName = borderRuleName;
borderRule.messages = stylelint.utils.ruleMessages(borderRuleName, {});

const hiddenRuleName = "psi/hidden-wins";

/** D192 — a hidden part stays hidden. Component CSS ships in a cascade layer
 * (D94), so an app's own unlayered `display` beats a plain
 * `[hidden] { display: none }` and shows the part; an important declaration in
 * a layer beats every unlayered one. */
const hiddenRule = (enabled) => (root, result) => {
  if (!enabled) return;
  if (!/\.module\.css$/.test(root.source?.input.file ?? "")) return;
  root.walkDecls("display", (decl) => {
    if (decl.value.trim() !== "none" || decl.important || decl.parent?.type !== "rule") return;
    if (!decl.parent.selectors.some((s) => s.replace(/:not\([^()]*\)/g, "").includes("[hidden]"))) return;
    stylelint.utils.report({
      ruleName: hiddenRuleName, result, node: decl,
      message: `"display: none" on [hidden] needs !important, or an app's own display shows the part (psi/hidden-wins, D192)`,
    });
  });
};
hiddenRule.ruleName = hiddenRuleName;
hiddenRule.messages = stylelint.utils.ruleMessages(hiddenRuleName, {});

const disabledRuleName = "psi/disabled-opacity";
const OFF_SELECTOR = /disabled|actionOff/i;

/** D215 — one disabled look. In a component CSS Module a rule for a disabled
 * control fades it with --psi-disabled-opacity, so a theme changes every
 * control at once. A literal 0.4 renders the same at the default, so no visual
 * test sees it. 1 and 0 are not a fade; a number beside the token, as the
 * floor under a focus ring, is allowed. */
const disabledRule = (enabled) => (root, result) => {
  if (!enabled) return;
  if (!/\.module\.css$/.test(root.source?.input.file ?? "")) return;
  root.walkDecls("opacity", (decl) => {
    if (decl.parent?.type !== "rule" || decl.value.includes("--psi-disabled-opacity")) return;
    const selectors = [];
    for (let rule = decl.parent; rule; rule = rule.parent) if (rule.type === "rule") selectors.push(...rule.selectors);
    if (!selectors.some((s) => OFF_SELECTOR.test(s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "")))) return;
    if (/^(0|1|0%|100%)$/.test(decl.value.trim()) || !/\d/.test(decl.value)) return;
    stylelint.utils.report({
      ruleName: disabledRuleName, result, node: decl,
      message: `literal opacity "${decl.value}" on a disabled control — bind var(--psi-disabled-opacity) (psi/disabled-opacity)`,
    });
  });
};
disabledRule.ruleName = disabledRuleName;
disabledRule.messages = stylelint.utils.ruleMessages(disabledRuleName, {});

export default [
  stylelint.createPlugin(ruleName, rule),
  stylelint.createPlugin(scopeRuleName, scopeRule),
  stylelint.createPlugin(focusRuleName, focusRule),
  stylelint.createPlugin(motionRuleName, motionRule),
  stylelint.createPlugin(borderRuleName, borderRule),
  stylelint.createPlugin(hiddenRuleName, hiddenRule),
  stylelint.createPlugin(disabledRuleName, disabledRule),
];
