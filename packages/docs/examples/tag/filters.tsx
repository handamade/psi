import { useState } from "react";
import { Tag } from "@handamade/psi-react";

export default function TagFilters() {
  const [cities, setCities] = useState(["Berlin", "Paris", "Rome"]);
  return (
    <div className="psi-gap-8" style={{ display: "flex", flexWrap: "wrap" }}>
      {cities.map((city) => (
        <Tag key={city} onDismiss={() => setCities((all) => all.filter((c) => c !== city))}>
          {city}
        </Tag>
      ))}
    </div>
  );
}
