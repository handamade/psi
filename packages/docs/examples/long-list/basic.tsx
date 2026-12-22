import { LongList } from "@handamade/psi-react";

const changed = ["Berlin", "Lisbon", "Madrid", "Oslo", "Paris", "Prague", "Vienna"];

export default function LongListBasic() {
  return (
    <LongList aria-label="Changed offices">
      {changed.map((city) => (
        <li key={city}>{city}: new opening hours</li>
      ))}
    </LongList>
  );
}
