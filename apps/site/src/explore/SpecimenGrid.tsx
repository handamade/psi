import type { Grid } from "@handamade/psi-docs/specimen";

import { specimens } from "./registry";

/** One docs page's cells. Plain HTML unless its specimen asks for `hydrate`:
 * each specimen is inert, so nothing in it takes focus or is read aloud. */
export function SpecimenGrid({ slug, title, grid }: { slug: string; title: string; grid: Grid }) {
  const { render, frame } = specimens[slug];
  return (
    <div className="explore-grid" style={{ gridTemplateColumns: `auto repeat(${grid.columns.length}, max-content)` }}>
      {grid.columns.length > 1 && (
        <div className="explore-row">
          {grid.columns.map((c, i) => (
            <span key={c} className="explore-label" data-head={c} style={{ gridColumn: i + 2 }}>
              {c}
            </span>
          ))}
        </div>
      )}
      {grid.rows.map((row) => (
        <div key={row} className="explore-row" data-row={row}>
          <span className="explore-label">{row === "" && grid.rows.length > 1 ? "default" : row.replace(/^\+/, "")}</span>
          {grid.cells.map((cell, index) =>
            cell.row === row ? (
              <div
                key={cell.id}
                data-cell={cell.id}
                data-variant={cell.variant ?? undefined}
                data-size={cell.size ?? undefined}
                data-column={cell.column}
                style={
                  grid.columns.includes(cell.column)
                    ? { gridColumn: grid.columns.indexOf(cell.column) + 2 }
                    : { gridColumn: "2 / -1", justifySelf: "start" }
                }
              >
                {frame ? (
                  <iframe
                    className="explore-frame"
                    title={`${title}, ${cell.label}`}
                    data-frame={`/docs/explore/frame/${slug}/${index}/`}
                    src={`/docs/explore/frame/${slug}/${index}/?theme=light&force=`}
                    loading="lazy"
                    tabIndex={-1}
                  />
                ) : (
                  <div className="explore-specimen" inert>
                    {render(cell.props)}
                  </div>
                )}
              </div>
            ) : null,
          )}
        </div>
      ))}
    </div>
  );
}
