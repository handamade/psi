---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`NumberInput` is a field for a percentage, an amount or a rate: `<NumberInput unit="%" fractionDigits={2} min={0} max={100} />`. (D178)

- **Exact.** The value is a decimal string (`"80.00"`) or `null`, so no decimal place is lost.
- **In the reader's notation.** It reads and writes the locale's marks and digits, and groups them once the field is left: `1,250,000.00` in English, `1.250.000,00` in German.
- **It never guesses.** Text that could be read two ways, such as `1,5` in English, stays as typed and is reported. It never rounds a number or moves it into range. `onProblemChange` tells your application what to say, once the field is left.
- **Steps, when you ask for them.** `step` lets the arrow keys change the number with its decimals kept: 1.08500 plus 0.0001 is 1.08510. The mouse wheel never changes it.
- The unit is read once by a screen reader. `name` submits the plain decimal, and a problem stops a native submit.

**Upgrade notes:** none
