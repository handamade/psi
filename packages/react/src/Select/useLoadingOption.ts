import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SelectHTMLAttributes } from "react";

/** The loading option's value while it is a status row and holds nothing. Not
 * the selected value, so a lookup by value never finds the row first. */
const PARKED = "psi-select-loading";

/** Whether the user can pick it: not disabled itself, nor through its optgroup. */
const isEnabled = (option: HTMLOptionElement) =>
  !option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled);

/** An option the user can pick that stands for something (D156). */
const isChoice = (option: HTMLOptionElement) => option.value !== "" && isEnabled(option);

/** Where a plain select with no default starts (D191): an empty first option,
 * disabled or not (a placeholder), else the first one the user can pick. An
 * empty option further down ("None") is an answer, not the start. */
const startOf = (options: HTMLOptionElement[]) =>
  options[0]?.value === "" ? options[0] : options.find(isEnabled);

/** Whether the list offers a choice; a lone "Choose…" or "All" is none. */
export function offersChoice(select: HTMLSelectElement): boolean {
  return Array.from(select.options).some(isChoice);
}

/** Keeps a Select's value while its options load (D156). Select renders one
 * option of its own, first in the list, with `optionRef` and `value={held}`.
 * The caller's options are children, so what they hold can only be read from
 * the DOM: after each render while loading, this either leaves the value to a
 * real option and turns ours into a disabled row, or selects ours and has it
 * carry the value, so a form still submits it. */
export function useLoadingOption(
  loading: boolean,
  value: SelectHTMLAttributes<HTMLSelectElement>["value"],
  defaultValue: SelectHTMLAttributes<HTMLSelectElement>["defaultValue"],
) {
  const controlled = value != null;
  const selectRef = useRef<HTMLSelectElement>(null);
  const option = useRef<HTMLOptionElement | null>(null);
  /** What our option held when it left the list selected; null otherwise. */
  const released = useRef<string | null>(null);

  // An uncontrolled default waits here through the first load only.
  const [pending, setPending] = useState(() => (loading ? String(defaultValue ?? "") : ""));
  if (!loading && pending !== "") setPending("");
  const held = controlled ? String(value) : pending;

  // React detaches a ref before it removes the element, so this is the last
  // moment to see whether our option was the selected one.
  const optionRef = useCallback((node: HTMLOptionElement | null) => {
    const leaving = option.current;
    released.current = node === null && leaving?.selected ? leaving.value : null;
    option.current = node;
  }, []);

  // D191: "" with no default and no pick yet means "nothing asked for", so the
  // select starts where the browser would; after a pick it is the empty option.
  const untouched = useRef(true);
  const atStart = () => !controlled && defaultValue == null && untouched.current;

  const choose = (target: HTMLOptionElement) => {
    // form.reset() goes back to the caller's default, not to our option.
    if (defaultValue != null && target.value === String(defaultValue)) target.defaultSelected = true;
    if (!target.selected) target.selected = true;
  };

  const place = (given: string) => {
    const select = selectRef.current;
    const ours = option.current;
    if (!select || !ours) return;
    // Our parked value is never a value; fall back to the default.
    const current = given === PARKED ? String(defaultValue ?? "") : given;
    const others = Array.from(select.options).filter((o) => o !== ours);
    // With two options of one value, the one the user is on stays.
    const on = select.selectedOptions[0];
    const stays = on && on !== ours && on.value === current;
    const match = stays ? on : others.find((o) => o.value === current);
    const real =
      current !== ""
        ? match
        : others.some(isChoice)
          ? !stays && atStart()
            ? startOf(others)
            : (match ?? others.find(isEnabled))
          : undefined;
    if (real) {
      // React set this at mount; left on, a reset would select the parked row.
      // Cleared first, since clearing it can drop selectedness.
      ours.defaultSelected = false;
      choose(real);
      ours.value = PARKED;
      ours.disabled = true;
    } else {
      ours.value = current;
      ours.disabled = false;
      if (defaultValue != null && current === String(defaultValue)) ours.defaultSelected = true;
      if (!ours.selected) ours.selected = true;
    }
  };

  useLayoutEffect(() => {
    if (loading) place(controlled ? held : (selectRef.current?.value ?? ""));
  });

  // The reset event, kept so its defaultPrevented can be read once React's
  // handler at the root has run; a pick after it sets this to null.
  const resetting = useRef<Event | null>(null);
  const latest = useRef({ place, defaultValue, loading });
  useLayoutEffect(() => {
    latest.current = { place, defaultValue, loading };
  });
  // form.reset() mid-load goes back to the default, and at any time undoes the
  // pick: the event fires before the reset runs, so wait one task.
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(resetTimer.current), []);
  useLayoutEffect(() => {
    const form = selectRef.current?.form;
    if (controlled || !form) return;
    const onReset = (event: Event) => {
      clearTimeout(resetTimer.current);
      resetting.current = event;
      resetTimer.current = setTimeout(() => {
        const ev = resetting.current;
        resetting.current = null;
        if (!ev || ev.defaultPrevented) return;
        untouched.current = true;
        if (!latest.current.loading) return;
        const now = String(latest.current.defaultValue ?? "");
        setPending(now);
        latest.current.place(now);
      }, 0);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [loading, controlled]);

  /** Marks the default's option as the one form.reset() returns to, when it
   * arrived after a pick (D191). Marking can select it, so the pick is put back. */
  const markDefault = (options: HTMLOptionElement[], select: HTMLSelectElement) => {
    const target = options.find((o) => o.value === String(defaultValue));
    if (defaultValue == null || !target || target.defaultSelected) return;
    const picked = select.selectedIndex;
    target.defaultSelected = true;
    select.selectedIndex = picked;
  };

  // The end of a load. A controlled select needs nothing: React selects the
  // option that matches `value` on every render.
  useLayoutEffect(() => {
    if (loading) return;
    // A reset whose timer the end of the load pre-empted: the default is the
    // value, unless the reset was cancelled.
    const ev = resetting.current;
    const wasReset = ev !== null && !ev.defaultPrevented;
    if (wasReset) untouched.current = true;
    const current = wasReset ? String(defaultValue ?? "") : released.current;
    resetting.current = null;
    released.current = null;
    const select = selectRef.current;
    if (controlled || !select) return;
    const options = Array.from(select.options);
    if (current !== null) {
      const real = current === "" && atStart() ? startOf(options) : options.find((o) => o.value === current);
      if (real) choose(real);
    }
    markDefault(options, select);
  }, [loading]);

  /** After the caller's onChange: an uncontrolled pick drops a held default. */
  const handlePick = () => {
    if (controlled || !selectRef.current) return;
    resetting.current = null;
    untouched.current = false;
    if (!loading) return;
    place(selectRef.current.value);
    setPending("");
  };

  return { selectRef, optionRef, held, handlePick };
}
