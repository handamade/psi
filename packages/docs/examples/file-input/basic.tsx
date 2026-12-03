import { useState } from "react";
import { Field, FileInput } from "@handamade/psi-react";

export default function FileInputBasic() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();

  return (
    <Field label="Card file" description="CSV, up to 10 MB." error={error}>
      <FileInput
        name="cards"
        accept=".csv"
        file={file}
        onFileChange={(next) => {
          // accept is only a hint: a dropped file can be of any type.
          const refused = next !== null && !next.name.toLowerCase().endsWith(".csv");
          setError(refused ? "Choose a CSV file." : undefined);
          setFile(refused ? null : next);
        }}
      />
    </Field>
  );
}
