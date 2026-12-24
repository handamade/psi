/** The literal members of a manifest type string, or null when any member is
 * not a string or number literal (then the value cannot be judged). */
export function literalUnion(type: string): Array<string | number> | null {
  const out: Array<string | number> = [];
  for (const part of type.split(" | ").map((p) => p.trim())) {
    const quoted = part.match(/^"(.*)"$/);
    if (quoted) out.push(quoted[1]);
    else if (/^-?\d+(\.\d+)?$/.test(part)) out.push(Number(part));
    else return null;
  }
  return out;
}

/** A name or a value from the code, cut so that a very long one cannot fill the answer (D205). */
export const clip = (text: string, max = 60) => (text.length > max ? `${text.slice(0, max)}…` : text);

export const show = (v: string | number | boolean) => (typeof v === "string" ? `"${clip(v)}"` : clip(String(v)));
