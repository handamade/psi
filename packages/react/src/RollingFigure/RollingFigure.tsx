import { useContext } from "react";
import type { HTMLAttributes, Ref } from "react";
import { formatValue, numberOf, numberParts } from "../format/formatValue.js";
import type { ValueFormat } from "../format/formatValue.js";
import { notationOf } from "../NumberInput/notation.js";
import { FormatsContext } from "../PsiProvider/useFormat.js";
import { Roll } from "./Roll.js";
import { cellsOf } from "./turns.js";
import styles from "./rolling-figure.module.css";

export interface RollingFigureProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The number. Money is in minor units and a percentage in points, as for
   * `useFormat`. `null` or `undefined` is a missing one, shown as "—". */
  value: number | string | null | undefined;
  /** How it is written: a `useFormat` format, such as `{ kind: "money",
   * currency: "EUR" }`. The language and your own defaults come from
   * `PsiProvider formats`. @default { kind: "count" } */
  format?: ValueFormat & { kind: "money" | "count" | "rate" | "percent" };
  className?: string;
  /** Forwarded ref to the `<span>`. */
  ref?: Ref<HTMLSpanElement>;
}

const COUNT = { kind: "count" } as const;

/** A number that rolls to its new value (D233): each digit turns to the next one
 * like a counter, up when the amount grows and down when it shrinks. For a total or
 * a headline figure that changes now and then because of something the reader did or
 * waits for. Not for a live price or a number in a busy table: those must be readable
 * all the time, so write them with `useFormat` or `Price`.
 *
 * It is ordinary text in the font, size and colour around it, so put it in a `Text`.
 * The new number is in place at once for a screen reader, a copy and a print; the
 * turning digits are drawn over it. It does not roll when it first appears, when only
 * the format changes, when it is struck, or under reduced motion. It is never a live region: say a
 * change that matters with `useAnnouncer`. */
export function RollingFigure({ value, format = COUNT, className, ref, ...rest }: RollingFigureProps) {
  const formats = useContext(FormatsContext);
  const parts = numberParts(value, format, formats);
  return (
    <span ref={ref} className={[styles.figure, className].filter(Boolean).join(" ")} {...rest}>
      <Roll
        text={formatValue(value, format, formats)}
        cells={parts && cellsOf(parts, formats.locale)}
        digits={notationOf(formats.locale).digits}
        amount={Math.abs(numberOf(value) ?? 0)}
        written={JSON.stringify([format, formats])}
      />
    </span>
  );
}
