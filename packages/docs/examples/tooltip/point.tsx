import { useId, useState } from "react";
import { PointTooltip } from "@handamade/psi-react";

const points = [
  { day: "11 Mar", amount: 40, x: 40 },
  { day: "12 Mar", amount: 84, x: 160 },
  { day: "13 Mar", amount: 20, x: 280 },
];

/** A plot that is one tab stop: the arrow keys move between points, the
 * tooltip follows, and the live region says each point once. The plot is an
 * `application` so a screen reader passes the arrow keys to it, and its
 * instruction line says they exist. The tooltip sits beside the plot, not
 * inside it, so its live region stays in the accessibility tree. */
export default function TooltipPoint() {
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const point = active === null ? null : points[active];
  return (
    <div style={{ position: "relative", inlineSize: 320, blockSize: 120 }}>
      <div
        role="application"
        aria-roledescription="chart"
        aria-label="Spending, 11 to 13 March"
        aria-describedby={hintId}
        tabIndex={0}
        style={{ position: "absolute", inset: 0 }}
        onFocus={() => setActive(0)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          e.preventDefault(); // or the page scrolls sideways under the plot
          if (e.key === "ArrowRight") setActive((i) => Math.min((i ?? -1) + 1, points.length - 1));
          else setActive((i) => Math.max((i ?? 1) - 1, 0));
        }}
      />
      <span id={hintId} className="psi-sr-only">
        Arrow keys move between points. Escape hides the details.
      </span>
      <PointTooltip
        open={point !== null}
        x={point?.x ?? 0}
        y={80}
        announce={point ? `${point.day}, spending €${point.amount}` : undefined}
        onDismiss={() => setActive(null)}
      >
        <strong>{point?.day}</strong>
        <span>Spending €{point?.amount}</span>
      </PointTooltip>
    </div>
  );
}
