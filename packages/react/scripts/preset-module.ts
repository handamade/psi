/** D169: a preset written by hand, for a pattern the generator cannot express
 * (lists, a promise, focus). The published preset must compile where it is
 * pasted, so a module's sibling imports are written into it. */

const IMPORT = /^import \{ ([^}]+) \} from "([^"]+)";\n/gm;
const ORDER = ["react", "@handamade/psi-react"];

const byName = (a: string, b: string) => {
  const [typeA, typeB] = [a.startsWith("type "), b.startsWith("type ")];
  if (typeA !== typeB) return typeA ? 1 : -1;
  return a < b ? -1 : a > b ? 1 : 0;
};

/** The module `file` as one self-contained source: each sibling it imports
 * (`./other.js`, read as `other.tsx`) once, before what uses it, and one
 * merged import per package. `read` returns a file's text or throws. */
export function bundlePresetModule(file: string, read: (file: string) => string): string {
  const packages = new Map<string, Set<string>>();
  const bodies: string[] = [];
  const seen = new Set<string>();

  const add = (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    const source = read(name);
    const body = source.replace(IMPORT, (_line, names: string, from: string) => {
      if (from.startsWith("./")) {
        add(from.slice(2).replace(/\.js$/, ".tsx"));
        return "";
      }
      if (!ORDER.includes(from)) {
        throw new Error(`preset module ${name}: imports "${from}", but a preset may use only ${ORDER.join(" and ")}`);
      }
      const set = packages.get(from) ?? new Set();
      for (const n of names.split(",")) if (n.trim()) set.add(n.trim());
      packages.set(from, set);
      return "";
    });
    if (/^import\b/m.test(body)) {
      throw new Error(`preset module ${name}: only \`import { … } from "…";\` on one line can be merged`);
    }
    bodies.push(body.trim());
  };
  add(file);

  const imports = [...packages]
    .sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b))
    .map(([from, names]) => `import { ${[...names].sort(byName).join(", ")} } from "${from}";\n`);
  return `${imports.join("")}\n${bodies.join("\n\n")}\n`;
}
