import { useContext, useEffect, useId } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import { numberFormatter } from "../format/formatters.js";
import { FormatsContext } from "../PsiProvider/useFormat.js";
import { useWords } from "../PsiProvider/words.js";
import styles from "./meter.module.css";

export type MeterKind = "limit" | "goal";
type MeterLevel = "ok" | "near" | "over" | "filling" | "reached";

export interface MeterProps {
  /** Names the meter. Shown above the bar, at the start. */
  label: ReactNode;
  /** The amount. Must be finite; otherwise development builds warn, and the
   * bar renders empty and is no meter. */
  value: number;
  /** The limit or the goal. Must be finite and above 0; otherwise development
   * builds warn, and the bar renders empty and is no meter. */
  max: number;
  /** `limit`: reaching `max` is bad, as in a budget. `goal`: reaching it is
   * good, as in savings. @default "limit" */
  kind?: MeterKind;
  /** The share of `max` where the warning starts, above 0 and at most 1. Only a
   * `limit` reads it, and only there is a wrong one warned about. @default 0.9 */
  warnAt?: number;
  /** Shown at the end of the label row, and read as the meter's value: "€340
   * of €500". `useFormat` writes the money. Say the limit, so an over-limit
   * value reads as over without the colour (WCAG 1.4.1). The default writes a
   * number that is not finite as "–"; your own text is left as it is. @default `${value} of ${max}` */
  valueText?: string;
  className?: string;
  /** Forwarded ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

const DEFAULT_WARN_AT = 0.9;

/** Boundaries are inclusive as written: 450 of 500 is near, and 500 of 500
 * is near for a limit and reached for a goal. */
function levelOf(ratio: number, kind: MeterKind, warnAt: number): MeterLevel {
  if (kind === "goal") return ratio >= 1 ? "reached" : "filling";
  if (ratio > 1) return "over";
  return ratio >= warnAt ? "near" : "ok";
}

/** A number that is not one reads as "–", in our words and the provider's. Intl writes it in words in some languages ("не число"). */
function readable(text: string, finite: boolean, locale: string | undefined): string {
  if (finite) return text;
  return text.replaceAll(numberFormatter(locale, {}).format(NaN), "–").replace(/[-\u2212]?(?:NaN|Infinity|∞)/g, "–");
}

/** A value against a limit or a goal (D165), such as €340 of a €500 budget.
 * A limit is neutral until `warnAt`, warning from there to `max`, and danger
 * past it. A goal fills in the accent and turns success at `max`. The root is
 * `role="meter"`, named by the label, with `valueText` as its value. It is not
 * progress through a task. */
export function Meter({
  label,
  value,
  max,
  kind = "limit",
  warnAt = DEFAULT_WARN_AT,
  valueText,
  className,
  ref,
}: MeterProps) {
  const words = useWords("Meter");
  const { locale } = useContext(FormatsContext);
  const labelId = useId();
  const validMax = Number.isFinite(max) && max > 0;
  const validValue = Number.isFinite(value);
  const validWarnAt = Number.isFinite(warnAt) && warnAt > 0 && warnAt <= 1;

  useEffect(() => {
    if (validMax || process.env.NODE_ENV === "production") return;
    console.warn(
      `Psi Meter: max must be a finite number above 0; got ${max}. ` +
        `It is no meter: the bar renders empty, and the label and valueText read as plain text.`,
    );
  }, [validMax, max]);

  useEffect(() => {
    if (validValue || process.env.NODE_ENV === "production") return;
    console.warn(
      `Psi Meter: value must be a finite number; got ${value}. ` +
        `It is no meter: the bar renders empty, and the label and valueText read as plain text.`,
    );
  }, [validValue, value]);

  useEffect(() => {
    if (validWarnAt || kind !== "limit" || process.env.NODE_ENV === "production") return;
    console.warn(`Psi Meter: warnAt must be above 0 and at most 1; got ${warnAt}. Using ${DEFAULT_WARN_AT}.`);
  }, [validWarnAt, warnAt, kind]);

  const ratio = validMax && validValue ? value / max : 0;
  const level = levelOf(ratio, kind, validWarnAt ? warnAt : DEFAULT_WARN_AT);
  const fill = Math.min(Math.max(ratio, 0), 1);
  const text = valueText ?? readable(words.valueText?.(value, max) ?? `${value} of ${max}`, validValue && Number.isFinite(max), locale);

  const meterAttrs: HTMLAttributes<HTMLDivElement> = validMax && validValue
    ? {
        role: "meter",
        "aria-labelledby": labelId,
        "aria-valuemin": 0,
        "aria-valuemax": max,
        "aria-valuenow": Math.min(Math.max(value, 0), max),
        "aria-valuetext": text,
      }
    : {};

  return (
    <div
      ref={ref}
      className={[styles.meter, className].filter(Boolean).join(" ")}
      data-level={level}
      {...meterAttrs}
    >
      <div className={styles.header}>
        <span id={labelId} className={styles.label}>
          {label}
        </span>
        <span className={styles.value}>{text}</span>
      </div>
      <div className={styles.track} aria-hidden="true" style={{ "--psi-meter-ratio": fill } as CSSProperties}>
        <div className={styles.fill} />
      </div>
    </div>
  );
}
