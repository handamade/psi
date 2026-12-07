import { useState } from "react";
import { PointTooltip } from "@handamade/psi-react";

const points = [
  { day: "11 Mar", amount: 40, x: 40 },
  { day: "12 Mar", amount: 84, x: 160 },
  { day: "13 Mar", amount: 20, x: 280 },
];

/** A plot that is one tab stop: the arrow keys move between points, the
 * tooltip follows, and the live region says each point once. */
export default function TooltipPoint() {
  const [active, setActive] = useState<number | null>(null);
  const point = active === null ? null : points[active];
  return (
    <div
      role="img"
      aria-label="Spending, 11 to 13 March"
      tabIndex={0}
      style={{ position: "relative", inlineSize: 320, blockSize: 120 }}
      onFocus={() => setActive(0)}
      onBlur={() => setActive(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") setActive((i) => Math.min((i ?? 0) + 1, points.length - 1));
        if (e.key === "ArrowLeft") setActive((i) => Math.max((i ?? 0) - 1, 0));
      }}
    >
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
