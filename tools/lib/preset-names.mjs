/** The names a published preset needs from `pkg`. A preset that is a module
 * says so in its import lines; its JSX and its type arguments
 * (`useRef<HTMLDivElement>`) also name things that are its own or the DOM's
 * (D169). A bare JSX preset has no imports, so its tags are the list. */
export function presetNames(preset, pkg) {
  if (!preset.startsWith("import ")) {
    return [...new Set([...preset.matchAll(/<([A-Z][A-Za-z0-9]*)/g)].map((m) => m[1]))];
  }
  const names = [];
  for (const [, list, from] of preset.matchAll(/^import \{ ([^}]+) \} from "([^"]+)";$/gm)) {
    if (from === pkg) names.push(...list.split(",").map((n) => n.trim().replace(/^type /, "")));
  }
  return [...new Set(names)];
}
