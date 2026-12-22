import { Component } from "react";
import type { RefObject } from "react";

interface CaretKeeperProps {
  inputRef: RefObject<HTMLInputElement | null>;
  /** The text about to be in the input. */
  text: string;
  /** The input is being edited: its text has no grouping. */
  editing: boolean;
  /** The text without its grouping marks. */
  strip: (text: string) => string;
}

type Selection = [start: number, end: number, direction: "forward" | "backward" | "none"];

/** Keeps the caret and the selection on the same digits when a field loses its
 * grouping (D178). Renders nothing. A class, because the selection must be read
 * just before React writes the new text, which only `getSnapshotBeforeUpdate`
 * does: in the `focus` event it is too early. `select()` on an unfocused input
 * fires `focus` before its selection can be read, and code that calls `focus()`
 * and then `select()` has not selected yet. */
export class CaretKeeper extends Component<CaretKeeperProps> {
  override getSnapshotBeforeUpdate(previous: CaretKeeperProps): Selection | null {
    const { inputRef, text, editing, strip } = this.props;
    const input = inputRef.current;
    if (!input || previous.editing || !editing || input.value === text) return null;
    const at = (index: number | null) => strip(input.value.slice(0, index ?? 0)).length;
    return [at(input.selectionStart), at(input.selectionEnd), input.selectionDirection ?? "none"];
  }

  override componentDidUpdate(_props: CaretKeeperProps, _state: unknown, selection: Selection | null) {
    if (selection) this.props.inputRef.current?.setSelectionRange(...selection);
  }

  override render() {
    return null;
  }
}
