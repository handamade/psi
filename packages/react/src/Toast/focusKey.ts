// The key that goes to the toasts (D207).
import { useEffect } from "react";
import type { RefObject } from "react";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import { isComposing } from "../internal/isComposing.js";

const MODIFIERS: Record<string, "altKey" | "ctrlKey" | "metaKey" | "shiftKey"> = {
  alt: "altKey", option: "altKey", control: "ctrlKey", ctrl: "ctrlKey", shift: "shiftKey",
  meta: "metaKey", cmd: "metaKey", command: "metaKey",
};

/** Whether `event` is the key written as "F8" or "Alt+T". A letter or a digit is
 * also known by its place on the keyboard: Option+T on a Mac types "†". */
export function isKey(event: KeyboardEvent, name: string): boolean {
  const parts = name.toLowerCase().split("+").map((part) => part.trim());
  const key = parts.pop();
  if (!key || parts.some((part) => !MODIFIERS[part])) return false;
  const wanted = new Set(parts.map((part) => MODIFIERS[part]));
  if (Object.values(MODIFIERS).some((modifier) => event[modifier] !== wanted.has(modifier))) return false;
  const typed = event.key.toLowerCase();
  if (typed === key) return true;
  return !/^[a-z0-9]$/.test(typed) && (event.code === `Key${key.toUpperCase()}` || event.code === `Digit${key}`);
}

const NOT_TYPED = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);
const TYPED = 'textarea, select, [contenteditable]:not([contenteditable="false" i]), [role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"]';

/** Whether the event comes from where someone types, inside a shadow root too. */
export function isTyping(event: KeyboardEvent): boolean {
  const el = event.composedPath()[0];
  if (!(el instanceof Element)) return false;
  return el.closest(TYPED) !== null || (el instanceof HTMLInputElement && !NOT_TYPED.has(el.type));
}

/** Focuses the region on `focusKey` while it holds a toast. The key is taken only
 * when focus got there: under a modal the region is inert. */
export function useFocusKey(regionRef: RefObject<HTMLElement | null>, focusKey: string | null) {
  const keyRef = useLatestRef(focusKey);
  useEffect(() => {
    const doc = regionRef.current?.ownerDocument;
    if (!doc) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const region = regionRef.current;
      if (!region || !keyRef.current || event.defaultPrevented || isComposing(event)) return;
      if (!isKey(event, keyRef.current) || isTyping(event)) return;
      if (!region.querySelector("[data-psi-toast]")) return;
      region.focus();
      if ((region.getRootNode() as Document | ShadowRoot).activeElement === region) event.preventDefault();
    };
    doc.addEventListener("keydown", onKeyDown);
    return () => doc.removeEventListener("keydown", onKeyDown);
  }, [regionRef, keyRef]);
}
