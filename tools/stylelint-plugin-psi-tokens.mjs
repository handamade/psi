import stylelint from "stylelint";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ruleName = "psi/component-tokens-only";
// border-width (D157) is named whole: the rest of --psi-border-* are colours.
const ALLOWED_GLOBAL = /^--psi-(?:(?:space|size|radius|text|font|duration|ease|motion|z|focus-ring)-|border-width$)/;
// componentName derived from filename: button.module.css → button; icon-button → button (declared alias)
const ALIASES = { "icon-button": "button", "field-stack": "field" };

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
        message: `${raw[1]} in "${decl.prop}" — bind a --psi-motion-* preset (feedback, move, emphasis), not the raw scale (psi/motion-presets, D141)`,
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

export default [
  stylelint.createPlugin(ruleName, rule),
  stylelint.createPlugin(scopeRuleName, scopeRule),
  stylelint.createPlugin(focusRuleName, focusRule),
  stylelint.createPlugin(motionRuleName, motionRule),
  stylelint.createPlugin(borderRuleName, borderRule),
];
