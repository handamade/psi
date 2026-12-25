---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

Dates and times, quick choices, and fields your app can empty (D210).

- **`DatePicker` and `DateRangePicker` take a time.** `time="minute"` or `time="second"` puts it beside the date, typed or chosen in the calendar's panel. The value is then `YYYY-MM-DDTHH:mm`, or `YYYY-MM-DDTHH:mm:ss`, with no zone. A day chosen without a time starts at 00:00 and, in a range, ends at 23:59; `fallbackTime` and `fallbackTimes` change that. Where a range does not fit on one line, its end goes under its start.
- **Quick choices.** `presets={[{ label: "Last 7 days", value: (today) => … }]}` puts buttons beside the field. A press fills it, clears its error, keeps the focus and is said once.
- **Why a day is off.** `isDateUnavailable` may return a reason, such as `"Bank holiday"`, in `Calendar` and both pickers. It shows under the days and is read with the day.
- **Empty a field that holds unreadable text.** In `NumberInput` and both date pickers a change of `value` from `""` to `null`, or back, replaces the text. The Forms guide shows the bindings for React Hook Form, with which `reset()`, `resetField()` and `setValue(name, null)` work.
- **`NumberInput` takes a `prefix`,** the counterpart of `unit`, with the look of `Input`'s.
- **Safari and Asian-language typing.** The Enter that ends a composition no longer counts as Enter in these fields.

**Upgrade notes:**

- `DateRangePicker`: closing the calendar after its second day no longer announces "Choose the start date".
- `NumberInput`, `DatePicker`, `DateRangePicker`: a `value` that changes from `null` to `""`, or from `""` to `null`, replaces text the field could not read. It stayed before.
- `NumberInput`: a `prefix` attribute, which did nothing visible, now shows before the number.
- `DatePicker`, `DateRangePicker`: full-width digits and marks, as an Asian-language keyboard types them, are read. They were `"unreadable"`.
- `Calendar`, `DatePicker`, `DateRangePicker`: `isDateUnavailable` may return a string, `null` or `undefined` beside a `boolean`. Only code that reads the function's type from these props, and expects a `boolean`, no longer compiles: wrap its result in `Boolean()`.
