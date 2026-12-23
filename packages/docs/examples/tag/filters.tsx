import { useState } from "react";
import { Stack, Tag } from "@handamade/psi-react";

export default function TagFilters() {
  const [cities, setCities] = useState(["Berlin", "Paris", "Rome"]);
  return (
    <Stack direction="row" gap={8}>
      {cities.map((city) => (
        <Tag key={city} onDismiss={() => setCities((all) => all.filter((c) => c !== city))}>
          {city}
        </Tag>
      ))}
    </Stack>
  );
}
