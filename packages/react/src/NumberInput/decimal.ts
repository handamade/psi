/** Exact decimals as plain strings (D178): an optional `-`, digits, and a point
 * before the decimal places. Internal to NumberInput. No value passes through a
 * JavaScript number, so nothing is rounded and trailing zeros stay. */

/** `1e21` and `1e-7` are how JavaScript writes a number a caller passed. Three
 * exponent digits cover every one of them. */
const DECIMAL = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d{1,3}))?$/;

const build = (negative: boolean, integer: string, fraction: string): string => {
  const whole = integer.replace(/^0+(?=\d)/, "") || "0";
  const sign = negative && /[1-9]/.test(whole + fraction) ? "-" : "";
  return sign + whole + (fraction && `.${fraction}`);
};

/** A caller's decimal in canonical form, or null when it is not one. */
export function toDecimal(input: string | number): string | null {
  const match = DECIMAL.exec(String(input).trim());
  if (!match || !(match[2] || match[3])) return null;
  let integer = match[2]!;
  let fraction = match[3] ?? "";
  const exponent = Number(match[4] ?? 0);
  if (exponent > 0) {
    integer += fraction.slice(0, exponent).padEnd(exponent, "0");
    fraction = fraction.slice(exponent);
  } else if (exponent < 0) {
    const digits = integer.padStart(-exponent, "0");
    integer = digits.slice(0, exponent);
    fraction = digits.slice(exponent) + fraction;
  }
  return build(match[1] === "-", integer, fraction);
}

/** How many decimal places a canonical decimal is written with. */
export const fractionLength = (value: string): number => value.split(".")[1]?.length ?? 0;

/** At least `least` decimal places, filled up with zeros. Zeros past `most` go;
 * any other digit there stays, so that it can be reported. */
export function padFraction(value: string, least: number | undefined, most = least): string {
  if (most === undefined) return value;
  const [integer, fraction = ""] = value.split(".");
  const kept = (fraction.slice(0, most) + fraction.slice(most).replace(/0+$/, "")).padEnd(least ?? 0, "0");
  return integer + (kept && `.${kept}`);
}

const scaled = (value: string, scale: number): bigint =>
  BigInt(value.replace(".", "") + "0".repeat(scale - fractionLength(value)));

export function compareDecimal(a: string, b: string): -1 | 0 | 1 {
  const scale = Math.max(fractionLength(a), fractionLength(b));
  const [x, y] = [scaled(a, scale), scaled(b, scale)];
  return x < y ? -1 : x > y ? 1 : 0;
}

/** The sum, with the longer of the two fractions: 1.08500 + 0.0001 = 1.08510. */
export function addDecimal(a: string, b: string): string {
  const scale = Math.max(fractionLength(a), fractionLength(b));
  const sum = scaled(a, scale) + scaled(b, scale);
  const digits = String(sum < 0n ? -sum : sum).padStart(scale + 1, "0");
  return build(sum < 0n, digits.slice(0, digits.length - scale), digits.slice(digits.length - scale));
}
