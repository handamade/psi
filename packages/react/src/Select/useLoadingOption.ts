import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { SelectHTMLAttributes } from "react";

/** The loading option's value while it is a status row and holds nothing. Not
 * the selected value, so a lookup by value never finds the row first. */
const PARKED = "psi-select-loading";

/** Whether the user can pick it: not disabled itself, nor through its optgroup. */
const isEnabled = (option: HTMLOptionElement) =>
  !option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled);

/** An option the user can pick that stands for something (D156). */
const isChoice = (option: HTMLOptionElement) => option.value !== "" && isEnabled(option);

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
    const match = on && on !== ours && on.value === current ? on : others.find((o) => o.value === current);
    const real =
      current !== ""
        ? match
        : others.some(isChoice)
          ? (match ?? others.find(isEnabled))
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
  const latest = useRef({ place, defaultValue });
  useLayoutEffect(() => {
    latest.current = { place, defaultValue };
  });
  // form.reset() mid-load goes back to the default: the event fires before the
  // reset runs, so wait one task.
  useLayoutEffect(() => {
    const form = selectRef.current?.form;
    if (!loading || controlled || !form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onReset = (event: Event) => {
      clearTimeout(timer);
      resetting.current = event;
      timer = setTimeout(() => {
        const ev = resetting.current;
        resetting.current = null;
        if (!ev || ev.defaultPrevented) return;
        const now = String(latest.current.defaultValue ?? "");
        setPending(now);
        latest.current.place(now);
      }, 0);
    };
    form.addEventListener("reset", onReset);
    return () => {
      form.removeEventListener("reset", onReset);
      clearTimeout(timer);
    };
  }, [loading, controlled]);

  // The end of a load. A controlled select needs nothing: React selects the
  // option that matches `value` on every render.
  useLayoutEffect(() => {
    if (loading) return;
    // A reset whose timer the end of the load pre-empted: the default is the
    // value, unless the reset was cancelled.
    const ev = resetting.current;
    const current = ev && !ev.defaultPrevented ? String(defaultValue ?? "") : released.current;
    resetting.current = null;
    released.current = null;
    if (current === null || controlled || !selectRef.current) return;
    const real = Array.from(selectRef.current.options).find((o) => o.value === current);
    if (real) choose(real);
  }, [loading]);

  /** After the caller's onChange: an uncontrolled pick drops a held default. */
  const handlePick = () => {
    if (!loading || controlled || !selectRef.current) return;
    resetting.current = null;
    place(selectRef.current.value);
    setPending("");
  };

  return { selectRef, optionRef, held, handlePick };
}
