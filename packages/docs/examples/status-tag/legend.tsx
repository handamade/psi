import { StatusGlyph } from "@handamade/psi-react";

export default function StatusGlyphLegend() {
  return (
    <div className="psi-gap-16 psi-text-14-20-regular" style={{ display: "flex", flexWrap: "wrap" }}>
      <span className="psi-gap-4" style={{ display: "inline-flex", alignItems: "center" }}>
        <StatusGlyph status="success" /> Online
      </span>
      <span className="psi-gap-4" style={{ display: "inline-flex", alignItems: "center" }}>
        <StatusGlyph status="danger" /> Offline
      </span>
    </div>
  );
}
