/**
 * Single-source keyboard/assistive-tech metadata, rendered into generated
 * docs (see scripts/emit-docs.ts). Every claim here is verified against the
 * component's implementation or an existing test assertion — see
 * docs/superpowers/task-7-report.md for the claim-by-claim evidence.
 */
export interface A11yEntry {
  keyboard: Array<{ keys: string; behavior: string }>;
  notes?: string;
  /** Machine-readable form of "Requires an accessible name": at least one of
   * these props or attributes must be present. Read by the MCP's check tool (D129). */
  accessibleName?: { oneOf: string[] };
}

export const a11yMeta: Record<string, A11yEntry> = {
  Button: {
    keyboard: [
      { keys: "Enter / Space", behavior: "Activates the button." },
      { keys: "Tab", behavior: "Focusable; visible focus ring via :focus-visible." },
    ],
    notes:
      "With href it renders an <a>; disabled anchors get aria-disabled, lose the href attribute, and suppress activation (D33). aria-disabled=\"true\" is the disabled state that keeps focus (D179): the same look, and a press by pointer, Enter or Space does nothing, a form's submit included; with href the link stays in the tab order. Say why it is off in text that aria-describedby names. busy (D184) blocks the press the same way while the button's own action is in flight: focus, the name and the width stay, the description is \"In progress\" (words.busy on PsiProvider), and nothing is announced, so say the outcome yourself. The press that sets busy on a link still opens it.",
  },
  IconButton: {
    keyboard: [{ keys: "Enter / Space", behavior: "Activates." }],
    accessibleName: { oneOf: ["aria-label"] },
    notes:
      "Requires an accessible name — pass aria-label. A Psi icon hides itself (aria-hidden), so the name is all that is read; hide an SVG of your own yourself. aria-disabled=\"true\" keeps focus and blocks the press, as on Button (D179), and so does busy, which swaps the icon for a loader and describes the button as \"In progress\" (D184).",
  },
  Input: {
    keyboard: [
      { keys: "Tab", behavior: "Focuses the native <input>; focus ring on the field. With revealable, the next stop is the show-password button." },
      { keys: "Space / Enter", behavior: "On the show-password button: shows or hides the password." },
    ],
    notes:
      "error draws the error look and sets aria-invalid (D175). Inside a Field, id, aria-invalid, aria-describedby and required are wired automatically (D49); standalone, write the message and point aria-describedby at it. A prefix or suffix of text is aria-hidden and is the first part of the description, so it is read once and is not in the name; an icon or a button is given as it is (D199). The clear button is not a tab stop, as in Combobox, because the keyboard already empties a field; it empties it as typing does, so the browser can undo it, and the focus stays in the field. The show-password button's name says what a press will do, so it has no pressed state. The password is never copied out of the field: spelling, correction and capitals are off, and submitting the form hides it first. Translatable: clearLabel, showPasswordLabel, hidePasswordLabel.",
  },
  Select: {
    keyboard: [
      { keys: "Tab", behavior: "Focuses the native <select>." },
      { keys: "Arrow keys / typeahead", behavior: "Native option navigation." },
    ],
    notes:
      "error: same contract as Input — sets a red border only. Inside a Field, aria-invalid and aria-describedby are wired automatically (D49); standalone, pair them yourself. No multiple (D130): pick several values with Combobox multiple. While loading (D156) the value reads loadingMessage, as a native option Psi adds; on a refetch that option is a disabled first row and the value stays. A polite, visually hidden live region says loadingMessage and loadedMessage only while the select has focus, and loadedMessage not at all in error or with nothing to choose; announce={false} removes it; under a PsiProvider the provider speaks instead and the Select has no region (D180). No aria-busy: it would sit on the focused control, where assistive tech may hold back its content. aria-describedby is untouched. In a hand-written <label> around the Select, the region's text joins the name, and a development build warns; use Field, <label for>, or a PsiProvider, which keeps the live text out of the label. Translatable: loadingMessage, loadedMessage.",
  },
  Combobox: {
    keyboard: [
      { keys: "Typing", behavior: "Opens the list and filters it; the first match is highlighted, or none with autoHighlight={false}." },
      { keys: "Arrow Down / Arrow Up", behavior: "Closed: opens the list on the picked option, or else the first / last. Open: moves the highlight, wrapping at the ends. Disabled options are reachable." },
      { keys: "Alt + Arrow Down / Alt + Arrow Up", behavior: "Alt + Down opens the list without highlighting an option; Alt + Up closes it." },
      { keys: "Page Down / Page Up", behavior: "Open: moves the highlight 10 options, stopping at the ends." },
      { keys: "Home / End", behavior: "Move the caret in the text (native); they never move the highlight." },
      { keys: "Enter", behavior: "Open: picks the highlighted option and never submits the form; single-select closes the list, multi-select keeps it open; on a disabled option it does nothing. Open with nothing highlighted, single-select: settles the text as blur does (emptied text clears the value, other edited text goes back to the picked label) and closes the list (D134); multi-select: does nothing and keeps the text. Closed: with edited text in a single-select, settles it and doesn't submit (D134); otherwise native (submits a form)." },
      { keys: "Escape", behavior: "Single-select: cancels the edit (D134). Open: closes the list and restores the picked label (empty with no value). Closed with edited text: restores the picked label. Either way it stops propagation, so a surrounding Dialog stays open; closed with unedited text it does nothing and reaches the Dialog. It never clears a value. Multi-select: open, closes the list; closed, clears the search text, if there is any." },
      { keys: "Tab / Shift + Tab", behavior: "Closes the list and moves focus on; picks nothing." },
      { keys: "Backspace (multi-select, empty input)", behavior: "Removes the last picked value." },
    ],
    notes:
      "Follows the ARIA 1.2 combobox pattern with list autocomplete (D130). Focus stays in the <input role=\"combobox\" aria-autocomplete=\"list\" autocomplete=\"off\">; aria-controls names the listbox, aria-expanded is true only while the popup shows a listbox with options (a \"No matches\" or loading line alone leaves it false, D134), and aria-activedescendant names the highlighted option while the list is open, which is also drawn with the highlighted background while the input keeps its focus ring. The popup is a manual popover on the top layer (it draws above a modal Dialog) holding a role=\"listbox\" (aria-multiselectable in multi-select, aria-busy while loading) named by the Field's label or the input's aria-label; options are role=\"option\" with aria-selected, aria-disabled where disabled, and a description joined into the name. With manyOptions only the options in view are in the page: each has aria-setsize and aria-posinset, so the whole list is counted, and the highlighted one is always among them (D226). The \"No matches\", loading and \"more\" lines are siblings of the listbox, never options; while one shows, the input's aria-describedby names it, after a Field's own message (D134). A polite, visually hidden live region says the result count after filtering (resultsLabel), the loading line, \"No matches\" for typed text or \"No options\" for an empty list; a read with options on screen is silent until it ends (D159). announce={false} removes it for an app that speaks through its own announcer, as on Field (D134), and onAnnounce hands that app each line (D159); under a PsiProvider the provider speaks and the Combobox has no region (D180). Inside a hand-written <label> its buttons and list join its name, and a development build warns: use Field or <label for>. When the options change, the highlight stays on the same option by value, else moves to the first, else clears; with autoHighlight={false} it clears when its option is gone, and typing clears it (D211). Options with a group stand in a role=\"group\" named by its heading, which is no option: the arrow keys and the result count pass it by (D211). The chevron, the clear button and each Tag's remove button are tabindex=-1, so the Combobox is one Tab stop; pressing them, or an option, keeps focus in the input. Single-select picks only from the list: on blur, unmatched text goes back to the picked label, and emptied text clears the value to null. valueLabel names a picked value the options don't hold (D134), and valueLabels does so for several (D191). Disabled while open, it closes and calls onOpenChange(false) once (D191). Disabled, a form does not submit its value (D211). At size 24 the clear button and the chevron each keep a 24px target (D191). The list opens and closes by itself unless open is set; then it shows exactly while open is true, and typing, the arrows, the chevron, Esc, Tab, blur and a pick only ask through onOpenChange (D134). required sets aria-required and a custom validity read from the value, not the text. Inside a Field the id, label, description, invalid and required wiring are automatic (D49). Translatable names: clearLabel, toggleLabel, removeLabel, emptyMessage, noOptionsMessage, loadingMessage, resultsLabel.",
  },
  Field: {
    keyboard: [
      { keys: "Tab", behavior: "Focus moves to the wrapped control; the label is announced with it." },
    ],
    notes:
      "Wires label association, aria-describedby, aria-invalid and required into a wrapped Input, NumberInput, Select, Textarea, FileInput, Checkbox or Switch automatically (a RadioGroup, a CheckboxGroup and a SegmentedControl take the label through aria-labelledby and the message, and keep their own id (D191); a press on the label moves the focus into them, as it does for a Select, D199), and the Field's id, aria-invalid and required win over the control's own props, so a caller's id cannot disconnect the label (set a known id with htmlFor) and a caller's aria-invalid={false} cannot hide the error (D135). A Checkbox or Switch in a Field that is not a group is named by the Field's label and its own; in group mode it takes aria-invalid only (D108). The error line is aria-live=polite; under a PsiProvider with announce={false} it is not live, and the provider's onAnnounce gets each new error (D180). Group mode renders fieldset/legend; with labelPosition=\"start\" it renders `<div role=\"group\">` named by its label through aria-labelledby, because a fieldset cannot share a FieldStack's columns (D115). required marks the label with an aria-hidden asterisk and flows required to the control; requiredText replaces the asterisk with a visible word such as \"(Required)\", also aria-hidden, because the control's required/aria-required is what assistive tech reads (D84). A control Psi did not write joins the same wiring through useFieldControl(): spread its result — id, aria-labelledby (a label-for names only a labelable element, and a custom control is usually not one), aria-describedby, aria-invalid, aria-required, required, each present only when the Field sets it — onto the element that takes focus (D84). For a native input, select or textarea, useFieldControl({ native: true }) leaves out aria-labelledby, which would replace the control's own label, and aria-required, which repeats required (D155). labelPosition=\"start\" puts the label beside the control, with the message under the control (D115); only the visual position changes.",
  },
  FieldStack: {
    keyboard: [
      { keys: "Tab", behavior: "Skipped — FieldStack itself is not focusable; focus moves through its Fields in source order." },
    ],
    notes:
      "Plain `<div>` with no role (D115): a form's column of Fields. labelPosition=\"start\" moves the labels beside their controls visually; the document order stays label, control, message, so reading and focus order are unchanged.",
  },
  Dialog: {
    keyboard: [
      { keys: "Esc", behavior: "Handled on keydown and always prevented, so the browser never closes the dialog itself (D149), even when focus has fallen back to the page body or sits in an element moved into the dialog from another part of the page (D177); then only the topmost open Dialog handles it. Dismisses via onClose('esc') when closeOnEscape (default: dismissible). An Escape a control inside already prevented, such as an open Menu's, is left to it, and so is one that ends an IME composition. An Escape while a native popover=\"auto\" or \"hint\" inside is open is left to the browser, which closes that popover (D152)." },
      { keys: "Tab", behavior: "Focus is trapped inside by the native <dialog> top layer; restored on close. A body that scrolls is a tab stop, between the close button and what is in it (D201)." },
      { keys: "Arrow keys, Page Up / Page Down, Home / End", behavior: "Scroll the body while it has focus, or a control in it that does not use the key (D201)." },
    ],
    notes:
      "Rendered with showModal(): aria-modal, inert background and focus restore come from the platform. title wires aria-labelledby; without title, pass aria-label. Backdrop click dismisses only when dismissible, and only when the press began on the backdrop, so a text selection dragged out of the panel does not (D177). placement=\"inline-start\"/\"inline-end\" pins the panel full-height to that edge — that is Psi's drawer, and it changes nothing about modality, the focus trap, focus restore or the dismissal reasons (D66). A drawer's footer is at the bottom of the window however short the body; its place in the tab order is the same (D213). Only the body scrolls, in a centred dialog and a drawer: the title, the close button and the footer stay in view, and a line (a border, so forced colours keep it) marks an edge with more content beyond it. While it scrolls the body is role=\"group\" with the dialog's name and a tab stop; the first focus still goes to the first control, and a dialog that opens again starts at the top. In a window 360px high or less (400% zoom) the whole panel scrolls (D201). On open={false} the dialog fades or slides out for 200ms where the browser can keep it on top; it is inert in that time, focus is already back, and reduced motion removes it (D201). onFocusReturn reports the platform's return of focus after close(), with reason \"close\" or \"unmount\"; focusing another element in it takes over (D147). It also reports the focus rescue below, before the move, with reason \"rescue\"; there preventDefault() leaves focus alone (D177). The icon-only close button is named by dismissLabel (default \"Close dialog\"). A footer button submits a form in the body through the native form attribute. Dialogs nested in the DOM and opened together stack with the inner one on top, and focus goes back one dialog at a time (D177). A close Dialog did not make is reported through onClose: \"form\" after a <form method=\"dialog\"> submit inside it (the submitter's value is on the element's returnValue), \"external\" for any other, such as code calling close(). If open stays true, Dialog reopens, so open is the only source of truth (D149). description renders supporting text under the title and wires it to aria-describedby, keeping any aria-describedby passed in. A dialog with no title, aria-label or aria-labelledby warns in development. A focused control removed or disabled while open hands focus to initialFocus, else to the dialog itself (tabIndex -1) (D152). A consumer's onClick and onCancel run before Dialog's own handlers.",
  },
  Checkbox: {
    keyboard: [{ keys: "Space", behavior: "Toggles. Native <input type=checkbox> underneath (visually hidden)." }],
    notes:
      "description is the box's description and not part of its name; it is inside the label, so a press on it toggles the box (D199). With no visible label the box answers to a press 24 by 24px around it (WCAG 2.5.8), and needs aria-label or aria-labelledby.",
  },
  CheckboxGroup: {
    keyboard: [
      { keys: "Tab", behavior: "Each box is its own stop, as native checkboxes are." },
      { keys: "Space", behavior: "Toggles the focused box." },
    ],
    notes:
      "Native checkboxes whose ticked values are one list (D199). Inside Field group the fieldset and legend form and name the group, so it adds no role; elsewhere it is role=\"group\" and takes the Field's label and message, or needs aria-label or aria-labelledby. A Field's error marks every box aria-invalid. A required Field asks for at least one box: a native submit is stopped with the browser's own message on the first box. No role says that a group is required, so say it in the Field's description.",
  },
  Textarea: {
    keyboard: [{ keys: "Tab", behavior: "A native <textarea>; Enter adds a line, it does not submit the form." }],
    notes:
      "Inside a Field, id/aria-describedby/aria-invalid/required are wired as for Input (D104). minLength and maxLength are native. With maxLength, a counter under the control shows {length} / {maxLength}; it is not a live region, and it joins aria-describedby so it is read with the field on focus, with a visually hidden \"characters\". With maxRows it grows with its text and then scrolls (D199); the page does not move.",
  },
  RadioGroup: {
    keyboard: [
      { keys: "Tab", behavior: "Enters the group on the checked radio, or the first one; one tab stop for the group." },
      { keys: "Arrow keys", behavior: "Move to the next or previous radio and select it (native radios sharing one name)." },
    ],
    notes:
      "Native radios sharing one name (D104). Inside Field group the fieldset and legend form and name the group, so RadioGroup adds no role; standalone it is role=\"radiogroup\" and needs aria-label or aria-labelledby. In a Field that is not a group it is a radiogroup with the Field's label and message, and the Field's label wins over its aria-label (D191). A required or invalid Field makes every radio required and aria-invalid.",
  },
  Radio: {
    keyboard: [{ keys: "Space", behavior: "Selects the focused radio when none is selected." }],
    notes: "Native <input type=radio> underneath (visually hidden), drawn like Checkbox on a circle. Takes its name, checked state, required and aria-invalid from its RadioGroup. description is its description and not part of its name, and a press on it picks the option (D199). With neither a label nor a description it answers to a press in 24 by 24px (WCAG 2.5.8, D211), and needs aria-label or aria-labelledby.",
  },
  Switch: {
    keyboard: [{ keys: "Space", behavior: "Toggles. Native checkbox input with role=\"switch\"; announced as a switch, not a checkbox." }],
    notes:
      "description is the switch's description and not part of its name; it is inside the label, so a press on it turns the switch (D211). aria-invalid, from a Field or from you, draws a danger outline around the track, on or off; the outline gives way to the focus ring (D191). Pair it with a message, since an outline alone says nothing. In forced colours the track keeps an edge, and a Highlight fill while on.",
  },
  Tag: {
    keyboard: [{ keys: "Enter / Space (dismiss button)", behavior: "onDismiss renders a real <button>; keyboard-dismissible." }],
    notes:
      "Passive label otherwise; not in the tab order without onDismiss. The dismiss button is named \"Remove\" followed by the tag's text (aria-labelledby, D153); dismissLabel replaces the whole name. Its target is 24px (a pseudo-element) around a 12px icon. When a tag that holds focus is removed, focus moves to the dismiss button of the tag now in its place, else to where focus came from; onFocusReturn sees or redirects the move (D147). struck strikes the label and starts the tag with a visually hidden \"No longer current:\" (struckLabel replaces or drops it), because a line is not announced.",
  },
  StatusTag: {
    keyboard: [{ keys: "Tab", behavior: "Not focusable." }],
    notes:
      "A passive <span>, not in the tab order, read as its label alone: name the status in words. The shape is aria-hidden and differs by outline, so the status rests on neither colour nor the shape (WCAG 1.4.1). statusLabel puts a visually hidden word before a label that does not name the status. struck strikes the label and starts the tag with a visually hidden \"No longer current:\" (struckLabel replaces or drops it), because a line is not announced. It is never a live region: announce a change of status yourself.",
  },
  StatusGlyph: {
    keyboard: [{ keys: "Tab", behavior: "Not focusable." }],
    notes: "Always aria-hidden. Put the status in words beside it.",
  },
  Tooltip: {
    keyboard: [
      { keys: "Tab (focus trigger)", behavior: "Shows immediately on focus (no delay)." },
      { keys: "Escape", behavior: "Hides every tooltip that shows (WCAG 1.4.13) and prevents the key's default, so a Dialog around it closes on the next Escape. An open Combobox, or Menu with focus in it, still closes on this one (D186)." },
    ],
    notes:
      "Hover opens after a short delay; the pointer can move onto the hint. The bubble is role=\"tooltip\" in a popover=\"manual\", so no ancestor cuts it and it closes no menu; it closes when the trigger scrolls out of view. While it shows, its id is added after the trigger's own aria-describedby; aria-* that a component such as Menu gives its trigger pass through to it (D186). The trigger must accept onFocus and onBlur (cloned in automatically); no ref forwarding is needed. In a jsdom test without the Popover API the tooltip is found by its role as before; with a polyfill of it, jsdom's stylesheet hides it, so pass { hidden: true }.",
  },
  PointTooltip: {
    keyboard: [
      { keys: "Escape", behavior: "Calls onDismiss while open (WCAG 1.4.13) and prevents the key's default, so a Dialog around the plot closes on the next Escape (D186). Without onDismiss the key is left alone." },
    ],
    notes:
      "Controlled by open; it never opens itself, and opens at once. The bubble is aria-hidden with pointer-events: none: the focusable plot names itself, and the bubble's words reach a screen reader through announce, spoken by the tooltip's own polite, atomic live region (psi-sr-only, mounted while closed). Set announce when the keyboard moves to a point, not on pointer moves. Keep it mounted and switch open: mounting it with announce already set is not spoken. Show the same values in a table view for anyone who cannot use the plot. It is the region for this one widget, as Combobox keeps one; it is not the page's announcer. liveRegion={false} leaves it out and onAnnounce hands the app each line; under a PsiProvider the provider speaks and there is no region here (D180).",
  },
  Popover: {
    accessibleName: { oneOf: ["aria-label", "aria-labelledby"] },
    keyboard: [
      { keys: "Enter / Space on the trigger", behavior: "Opens it and moves focus inside, or closes it (native button behavior)." },
      { keys: "Tab / Shift Tab", behavior: "Moves through the content, then on to the control after or before it in the page; there it reports onClose(\"tab\") and leaves focus where Tab put it. Focus is not trapped." },
      { keys: "Esc", behavior: "Reports onClose(\"esc\") and prevents the key's default, so a Dialog around it closes on the next Escape. One that an open Menu, Select, Combobox, Tooltip or Popover inside took is left to it." },
    ],
    notes:
      "role=\"dialog\" without aria-modal, in the top layer (D198): the page behind stays usable and readable. It requires an accessible name: aria-label, or aria-labelledby with the id of a heading inside; development builds warn without one. The trigger gets aria-haspopup=\"dialog\", aria-expanded and aria-controls, and must pass them to a button. On opening, focus goes to initialFocus, else the first control inside, else the panel (tabindex -1, never a Tab stop). It goes back to the trigger on closing, unless a press outside or Tab put it somewhere else. A focused control inside that is removed or disabled hands focus to initialFocus, else the panel. onFocusReturn reports both moves, reasons \"close\" and \"rescue\", and can take them over (D147, D152). The panel comes after the trigger in the page, so a screen reader reads on into it.",
  },
  Panel: {
    keyboard: [
      { keys: "Tab", behavior: "Skipped — Panel itself is not focusable; focus moves through its children." },
    ],
    notes:
      "Plain <div> container with no implicit role. Pass aria-* host props if the panel should announce as a region.",
  },
  Stack: {
    keyboard: [
      { keys: "Tab", behavior: "Skipped — Stack itself is not focusable; focus moves through its children in source order." },
    ],
    notes:
      "Plain <div> with no role (D109): a column, or a row that wraps (D193), with a gap. Visual order is source order, so reading and focus order match.",
  },
  Grid: {
    keyboard: [
      { keys: "Tab", behavior: "Skipped — Grid itself is not focusable; focus moves through its items in source order. With useGridKeys (D220): one stop, at the button or link used last; fields keep a stop of their own, and with its `tile` option (D239) Tab goes from a field to a button of the same tile." },
      { keys: "With useGridKeys: arrow keys", behavior: "To the next button or link that way, as they are seen on the screen. Up and down keep to their column through a short row." },
      { keys: "With useGridKeys: Home / End, Ctrl+Home / Ctrl+End", behavior: "The ends of the row; the first and the last of all." },
      { keys: "With useGridKeys: Page Up / Page Down", behavior: "As many rows as fit in the view." },
    ],
    notes:
      "A plain <div> with no role, or with as=\"ul\" / \"ol\" a list that says role=\"list\", because Safari drops the role from a list without markers (D193). It is not role=\"grid\": the arrow keys do nothing unless useGridKeys adds them (D220), which sets no role either, so give the wall role=\"group\" and a name. When the tile with the focus goes away or its button is disabled, the wall itself takes the focus and the next arrow goes on from the same place. The items fill the rows in source order, so reading and focus order match what is seen.",
  },
  CardAction: {
    keyboard: [
      { keys: "Tab", behavior: "One stop for the card; the focus ring is drawn around the card." },
      { keys: "Enter", behavior: "Follows the link, or presses the button; Space presses the button too." },
    ],
    notes:
      "The card's one real link or button, stretched over it (D206). Its name is its own text, the card's title, not the whole card, so other text in the card is read as plain text and other controls keep their own names and tab stops. In a Card with selected, a button has aria-pressed and a link aria-current=\"true\" while selected. Text under it cannot be selected with a mouse.",
  },
  ButtonGroup: {
    keyboard: [{ keys: "Tab", behavior: "Each button is its own stop." }],
    accessibleName: { oneOf: ["aria-label", "aria-labelledby"] },
    notes:
      "role=\"group\" (D206). Requires an accessible name, aria-label or aria-labelledby: name what the buttons act on. Not role=toolbar, so no arrow keys. Each button keeps its own name, state and focus ring.",
  },
  Chip: {
    keyboard: [
      { keys: "Tab", behavior: "Each chip is its own stop." },
      { keys: "Space / Enter", behavior: "Turns the chip on or off." },
    ],
    notes:
      "A <button type=\"button\"> with aria-pressed (D206), in a group of one choice as well, because a second press clears it, which a radio cannot do. A check mark shows that it is on, so that does not rest on colour (WCAG 1.4.1), in forced colours too. aria-disabled keeps focus and blocks the press, as on Button (D179). What the filter did is not announced: say the new count yourself.",
  },
  ChipGroup: {
    keyboard: [{ keys: "Tab", behavior: "Each chip is its own stop; there are no arrow keys." }],
    notes:
      "role=\"group\" (D206). Give it aria-label or aria-labelledby, or put it in a Field, whose label and message it takes, as CheckboxGroup does; a press on that label moves the focus to the first chip.",
  },
  Divider: {
    keyboard: [],
    notes:
      "An <hr>: a separator to a screen reader, with aria-orientation when vertical (D206). decorative takes it out (role=\"none\"), for a line that repeats what a heading or the spacing already says.",
  },
  Card: {
    keyboard: [
      { keys: "Tab", behavior: "Skipped — Card itself is not focusable; focus moves to the link or button in it. With hoverLift the card lifts while the keyboard is there." },
    ],
    notes:
      "A plain <div> with no role. edge=\"dashed\" is not said to a screen reader: put the state in words too, such as a Tag (D193). selected is a look only (D206): a CardAction in the card announces it, or a ticked Checkbox or Radio of your own; development builds warn when nothing in the card is pressed, ticked or current.",
  },
  Text: {
    keyboard: [{ keys: "Tab", behavior: "Not focusable." }],
    notes:
      "Renders the element `as` names (p by default). Use h2–h4 for a heading at its outline level, whatever its `size`. The page's h1 is PageHeading (D118). struck strikes the text and starts it with a visually hidden \"No longer current:\" (struckLabel replaces or drops it), because a line is not announced (D153).",
  },
  PageHeading: {
    keyboard: [{ keys: "Tab", behavior: "Not focusable." }],
    notes:
      "Renders the page's one h1 (D118). Use one per screen, as the first thing in the page: inside an AppShell, the page's first child, after any banner. Sub-headings are Text as=\"h2\" or \"h3\". It has no as or size prop, because a page heading is always the h1. actions renders beside the h1, never inside it, so the heading's name stays the title alone; in the DOM and the tab order they come after it, in one row or under it (D182). A sentence about the page is a Text after the heading, not part of it, so the page's name stays short (D216).",
  },
  Toolbar: {
    keyboard: [
      { keys: "Tab", behavior: "Moves through the controls in DOM order — no roving tabindex (deliberately not role=toolbar, D52)." },
    ],
    notes:
      "With aria-label it renders role=group so the control cluster announces with a name; unlabeled it is a plain layout div.",
  },
  Menu: {
    keyboard: [
      { keys: "Arrow Down / Arrow Up", behavior: "Moves between items, wrapping at both ends. Disabled items are reachable, so a user learns they exist, and cannot be activated (D131)." },
      { keys: "Home / End", behavior: "Jumps to the first or last item." },
      { keys: "Any single printable key", behavior: "Typeahead — focuses the first item whose label starts with the typed prefix; the prefix resets after 500ms. Keystrokes with Meta/Ctrl/Alt held are ignored." },
      { keys: "Esc", behavior: "Suppresses the platform's own dismissal and reports onClose(\"esc\"); the menu stays open until the consumer flips `open` (D50)." },
      { keys: "Enter / Space", behavior: "Activates the focused item (native button behavior), or follows it when it is a link (D204)." },
      { keys: "Arrow Down / Arrow Up on the closed trigger", behavior: "Opens the menu on its first / last item by clicking the trigger, since Menu cannot open itself; the consumer's onClick flips `open` (D102)." },
      { keys: "Tab / Shift Tab", behavior: "Reports onClose(\"tab\") and lets focus move on to the next control; the consumer flips `open`, and focus is not pulled back to the trigger (D102)." },
    ],
    notes:
      "Opens on the native top layer via popover=\"auto\", which supplies light dismiss. Controlled-only: every dismissal path (esc, item-select, outside) only reports onClose(reason) — the consumer must flip `open` to actually close it; outside is the one path the platform has already acted on by the time it is reported. Opening moves focus to the first item — Menu takes focus off the trigger as soon as `open` becomes true. A re-render that removes the focused item moves focus to the item now at its position, or the last item; an emptied menu holds focus itself (tabindex=-1, never a Tab stop), so Esc and Tab still report their own reasons (D131). Focus returns to the trigger when the menu actually closes, and only if focus is still inside the menu, so a light dismiss onto another control does not steal focus back. The menu is named by its trigger through aria-labelledby (D179): its visible label, or an icon-only trigger's aria-label. Pass aria-label or aria-labelledby only to say something else. Placement uses CSS anchor positioning where supported and a JS fallback below that floor; below it there is no collision flip. Past --psi-menu-max-height (the shared --psi-popup-max-height, 320px) the menu scrolls and the focused item stays in view; a menu taller than the room on both sides of its trigger opens on the larger side and fills it (D131). onFocusReturn reports the return of focus to the trigger, reason \"close\", and can take it over or decline it (D147).",
  },
  MenuItem: {
    keyboard: [
      { keys: "Enter / Space", behavior: "Activates; Menu reports onClose(\"item-select\") but does not close itself. A link is followed by both keys." },
      { keys: "Ctrl / Cmd / Shift + press", behavior: "On a link: the browser opens it elsewhere. Nothing is reported, and the menu stays open." },
    ],
    notes:
      "Renders a real <button>, or an <a role=\"menuitem\"> with href or your router's link as the only child (D204), which can be opened in a new tab or copied. A disabled link has no href. disabled sets aria-disabled (not the disabled attribute) so the item stays focusable and discoverable: the arrow keys, Home, End and typeahead reach it (D131), and activating it does nothing and reports nothing. variant=\"danger\" is for destructive actions only.",
  },
  MenuSubmenu: {
    keyboard: [
      { keys: "Arrow Right / Enter / Space", behavior: "Opens the submenu on its first item. In right-to-left, Arrow Left." },
      { keys: "Arrow Left / Esc", behavior: "In the submenu: closes it and returns to its item; the menu stays open. In right-to-left, Arrow Right." },
      { keys: "Arrow Down / Arrow Up / Home / End / a letter", behavior: "Move within the level that has focus. A submenu the pointer opened closes when focus moves on from its item." },
      { keys: "Tab / Shift Tab", behavior: "Leaves the whole menu: Menu reports onClose(\"tab\")." },
    ],
    notes:
      "The item is a <button role=\"menuitem\"> with aria-haspopup=\"menu\", aria-expanded and aria-controls, and it names its submenu (D204). The chevron is aria-hidden. A pointer that rests on the item for 100ms opens the submenu and leaves focus on the menu; a press opens it at once, and on a touch screen the next press closes it. While the pointer is on its way into the submenu, the items it passes do not close it. Choosing an item in it closes everything through Menu's onClose(\"item-select\"). It opens at the inline end, first item level with its own; without room there at the other side, then under or over its item, as on a phone.",
  },
  MenuRadioGroup: {
    keyboard: [
      { keys: "Arrow Down / Arrow Up", behavior: "Move focus, as through any items of the Menu, and in and out of the group. They do not change the value." },
    ],
    notes:
      "role=\"group\" around its role=\"menuitemradio\" items (D193). Name it with aria-label or aria-labelledby when the menu holds more than this group.",
  },
  MenuRadioItem: {
    keyboard: [{ keys: "Enter / Space", behavior: "Sets the group's value and Menu reports onClose(\"item-select\"). On the value the group already has, only the second. With closeOnSelect={false} (D204) the menu stays open and focus stays on the item." }],
    notes:
      "Renders a real <button> with role=\"menuitemradio\" and aria-checked (D193). The tick is aria-hidden: aria-checked says it. disabled works as on MenuItem.",
  },
  MenuCheckboxItem: {
    keyboard: [{ keys: "Enter / Space", behavior: "Reports the other state and Menu reports onClose(\"item-select\"). With closeOnSelect={false} (D204) the menu stays open and focus stays on the item." }],
    notes:
      "Renders a real <button> with role=\"menuitemcheckbox\" and aria-checked (D193). The tick is aria-hidden: aria-checked says it. disabled works as on MenuItem.",
  },
  MenuSeparator: {
    keyboard: [],
    notes: "Non-interactive rule with role=\"separator\" — exposed to assistive tech as a separator, never focusable, and skipped by roving navigation.",
  },
  MenuText: {
    keyboard: [],
    notes:
      "A line of text that is not an action (D99): inside the role=\"menu\" element with no role of its own, never focused, skipped by the arrows, Home, End and typeahead, and never aria-hidden. In a menu's focus mode a screen reader reaches it by browse mode or the VoiceOver cursor. To have it spoken on entering the menu, give it an id and pass that id to Menu's aria-describedby; that is off by default, because a description may be spoken on every open.",
  },
  Table: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches the header's buttons (select all, open all, one per sortable column), then each row's checkbox and open button, then the controls in its cells and in an open detail." },
      { keys: "Enter / Space", behavior: "On a row's open button: opens or closes the row's detail, focus stays (D200). On a header: asks for the next direction of that column." },
      { keys: "With grid: Tab / Shift+Tab", behavior: "One stop: into the table at the cell used last, or the first cell of the first row, and out of it. Inside a cell that was entered: its next control, and from the last one out of the table." },
      { keys: "With grid: arrow keys", behavior: "The next cell that way, header row included; they stop at the edges. Right to left, left and right follow what is seen." },
      { keys: "With grid: Home / End, Ctrl+Home / Ctrl+End", behavior: "The first and last cell of the row; the first cell of the first row and the last cell of the last one." },
      { keys: "With grid: Page Up / Page Down", behavior: "As many rows as fit in the view, less the sticky header." },
      { keys: "With grid: Enter or F2, Escape or F2", behavior: "Into a cell with several controls, a field, or a control beside text; and back out to the cell. While inside, the arrow keys belong to the control." },
      { keys: "With grid: Space, Shift+Space", behavior: "Space presses or ticks the control that has the focus. Shift+Space ticks the row from any of its cells, when the table is selectable." },
      { keys: "With resizableColumns: Tab, in a grid F2", behavior: "To the width handle at the end of a header. In a grid F2 goes there from the sort button, or Enter from a header without one, and Escape or F2 comes back." },
      { keys: "On a width handle: Left / Right, with Shift, Home / End, Enter", behavior: "8px narrower or wider, 32px with Shift, following the screen from right to left; the least and the greatest width; the first width. Escape takes a drag back." },
      { keys: "With movableColumns: Alt+Left / Alt+Right", behavior: "On a header's button, its handle or the header cell: moves the column one place that way. The focus stays with it." },
      { keys: "With grid and groups: Enter / Space, Left", behavior: "Enter or Space on a group's name opens or closes it, and Enter on a subtotal does too. Left on the first cell of a row goes to the name of its group; Left and Right open and close nothing. Right to left it is Right." },
    ],
    notes:
      "Native <table> markup, so a screen reader's table commands work. With expandable, a row with a detail gets a button named \"Details of row Acme\" (expandRowLabel, then the row header or the row's position); its name never changes and aria-expanded says the state. aria-controls is set only while the detail is in the page. The detail is a second <tr> after the row, with one cell across every column, so it is the next thing read. aria-sort is on the first sorted column only, as ARIA asks: with sorts, a column sorted second or later has none, and the button of every sorted column is described \"Sorted 2 of 3, descending\" (sortOrderLabel). A header that sorts one way and has nothing left to ask for is aria-disabled and stays a tab stop. With grid (D220) it is role=\"grid\", with aria-multiselectable when selectable and aria-selected on the rows. A cell with one button, link or checkbox and nothing else gives that control the focus, so Enter and Space work at once; any other cell takes the focus itself and is read whole. A menu's button opens with Enter, since Arrow Down goes to the next row. The focus stays on its cell while values change and when the rows get a new order. When its row is removed, also by a Dialog the row opened, the focus goes to the same column of the row now in its place, and when its button is disabled, to that button's cell: to the cell, not to a button, so that a key on its way does not press the button of another row. An open detail is one cell of its own row. Leave grid off a table that is only read: a grid takes over the table commands of a screen reader. Pinned columns change nothing in the markup or the reading order, and never cover the focused cell. With rows (D221) only the rows in view are in the page: aria-rowcount says how many there are, header included, and aria-rowindex which one each is. The row with the focus stays in the page while it is scrolled away. The browser's own search does not find a row that is not drawn, so give the table a search of your own. With resizableColumns (D222) each handle is a separator with a value, named \"Resize\" and its header, and the header cell is named by its label alone, so the handle is not read with every cell. The value is read as it changes: \"128 pixels\". With movableColumns each move is said politely, \"Amount, column 3 of 9\", and at an edge the same line says that nothing changed. A header with no button and no handle is then a tab stop, or its column could not be moved. By touch a header cannot be dragged: offer the column-settings pattern, which also is the way without dragging (WCAG 2.5.7). Words: PsiProvider words.Table.",
  },
  TableGroupRow: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches the button with the group's name. In a grid the table has one Tab stop, and the arrow keys go to it." },
      { keys: "Enter / Space", behavior: "Opens or closes the group; focus stays on the button." },
    ],
    notes:
      "A <tr> whose first cell is a <th scope=\"row\"> with a <button aria-expanded> in it, named by the label and the count: \"EUR/USD 412 rows\" (countLabel translates the words). The number drawn is aria-hidden, and so is the chevron. The name's cell takes the columns of the checkbox and the open button too, so no empty cell stands before it. It has no checkbox and no aria-selected. In a <Table grid> the table is role=\"treegrid\" while it has groups, and rows get aria-level and groups aria-expanded; without grid none of these is set, since a plain table has no levels, and the button alone says the state.",
  },
  TableCaption: {
    keyboard: [
      { keys: "Tab", behavior: "Not a tab stop. With tabIndex={-1} the consumer moves focus to it after a page change, and the shared ring is drawn inside the caption." },
    ],
    notes:
      "Renders <caption>, which names the table for assistive tech and is visible, unlike an aria-label on Table. Put the range in `detail` (\"Rows 51–100 of more than 100,000\") so that moving focus to the caption after a token-paged page change reads the new range (D85). sticky keeps both lines in view while the table scrolls sideways (D200). Remaining attributes land on the element. The table's name is the whole caption: the name line, a count (D204) and the detail (\"Cards 238 Rows 1–50\").",
  },
  TableContainer: {
    keyboard: [
      { keys: "Tab", behavior: "A tab stop, so the region can be scrolled from the keyboard in every browser; draws the shared focus ring outside its frame. Around a Table with grid it is none: the grid's keys scroll it (D220)." },
      { keys: "Arrow keys / Page Up / Page Down / Home / End", behavior: "Scroll the region while it has focus (native)." },
    ],
    notes:
      "A <div role=\"region\"> that scrolls its Table both ways and keeps a stickyHeader at its top (D126); maxBlockSize caps its height. It draws the frame, so the table inside drops its own. Named by the table's TableCaption through aria-labelledby (the caption gets an id if it has none); pass aria-label or aria-labelledby instead when there is no caption. Inside it the caption sits within the frame and scrolls with the content; focusing it after a page change scrolls it back into view. With sticky it does not scroll away sideways (D200).",
  },
  CursorPagination: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches the Previous and Next buttons in order; a disabled direction is skipped." },
      { keys: "Enter / Space", behavior: "Activates the focused button (native button behavior). If that disables it — Next on the last page — focus moves to the other direction (D127). While busy a press does nothing (D200)." },
    ],
    notes:
      "A <nav> named \"Pagination\" (override with aria-label) holding two ghost Buttons with visible words — Previous and Next, translatable through previousLabel/nextLabel — each with a chevron that only reinforces the word (D85). A direction that is unavailable is disabled, not hidden. It holds no state: the consumer holds the page tokens and answers hasPrevious/hasNext. Pair it with a TableCaption whose detail states the range, and move focus there after a page change. When focus stays in the pager instead, pass page, the number you count: the page reached with Previous or Next is then said politely, once it has arrived (D182). pageMessage translates it. Without page nothing is said, so a caption that takes focus is not read on top of it. busy (D200) keeps focus on the pressed button, which is described \"In progress\", and leaves the other aria-disabled; focus moves and the page is said when it ends. Under a PsiProvider the provider speaks instead and the pager has no live region; its own announce wins (D180).",
  },
  Pagination: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches First, Previous, each page button, Next, Last, the page field and Go in order; a disabled button is skipped, and the ellipsis is not a stop." },
      { keys: "Enter / Space", behavior: "Activates the focused button (native button behavior). If Previous or Next reaches an end and disables itself, focus moves to the current page's button (D127), and so it does for First and Last. While busy a press does nothing (D200)." },
      { keys: "Enter in the page field", behavior: "Goes to the typed page, or to the last one when the number is past it, empties the field and keeps focus there (D200). It does not submit a form around the pager." },
    ],
    notes:
      "A <nav> named \"Pagination\" (override with aria-label). The arrows are icon-only IconButtons named \"Previous page\" and \"Next page\" — translatable through previousLabel/nextLabel. The current page's button carries aria-current=\"page\"; the ellipsis is aria-hidden. The slot count and slot width are fixed, so the arrows do not move under the pointer as the page changes (D127). At or below 560px of viewport the wide form's extra pages are display: none, so they leave the tab order and the accessibility tree too. After a page change focus stays in the pager. A page reached with Previous or Next is said politely, \"Page 3 of 12\", once page has changed (D182): the focused arrow keeps its name, so nothing else would report it. A page button says itself through aria-current. pageMessage translates the message; announce={false} silences it when the application announces the page or moves focus. The page typed in the field is said too. busy (D200) keeps focus on the pressed button, which is described \"In progress\", and leaves the others aria-disabled; focus moves and the page is said when it ends. The range is plain text before the buttons and is not announced. Under a PsiProvider the provider speaks instead and the pager has no live region; its own announce wins (D180).",
  },
  Toast: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches the action and the dismiss button in DOM order. Esc is not a dismissal — a toast is not modal and traps nothing." },
      { keys: "Enter / Space", behavior: "Activates the focused action or dismiss button." },
    ],
    notes:
      "Presentational and controlled (D64): onDismiss reports and the owner disposes; Toast never removes itself. It carries no role/aria-live of its own — politeness belongs to ToastRegion's two persistent wrappers. The variant's meaning is announced by a visually hidden status word (\"Success:\", \"Warning:\", \"Error:\"), never by colour and icon shape alone; the icon is aria-hidden. neutral has no status and gets no prefix. statusLabel replaces that word with a translated one, or drops it with null (D83). politeness tells ToastRegion which wrapper speaks the toast; unset, the variant decides. The dismiss button requires no props — it is labelled \"Dismiss notification\", and dismissLabel (also on show() and ToastProvider) renames it, e.g. to a translated string (D117).",
  },
  ToastRegion: {
    keyboard: [
      { keys: "Tab", behavior: "Moves into the stacked toasts' controls in DOM order. The region itself is not a Tab stop: it takes focus only from its key, and as the last place for a removed toast's focus (D136)." },
      { keys: "F8", behavior: "Puts focus on the region while it holds a toast (D207); Tab then goes to the first button in it. Does nothing where someone types, under a modal dialog, or when the event was prevented. focusKey names another key, or null for none. On a Mac keyboard F8 may need Fn." },
    ],
    notes:
      "Is itself a role=\"region\" landmark named by aria-label (default \"Notifications\"; a caller's role never replaces it, D90), and renders two always-present live wrappers — role=\"status\"/aria-live=\"polite\" and role=\"alert\"/aria-live=\"assertive\", both aria-atomic=\"false\" so a screen reader speaks only the message that was added, not what is already there (D90) — and routes each child into one. A Toast or an Announcement that names its politeness goes where it says (D83); a Toast that names none is routed by variant (neutral/success polite, warning/danger assertive). Whatever it holds, the region contains exactly two live regions. Remaining HTML attributes, data-* included, land on the root element, so it can be marked data-react-aria-top-layer and stay exposed while a React Aria overlay is open. Both stay in the DOM when the queue is empty: a live region announces mutations to a subtree that already existed, so a wrapper mounting with its first toast would leave that toast unannounced. Sits on the native top layer via popover=\"manual\", so a toast raised from inside a modal Dialog is still painted above the backdrop, but showModal() makes everything outside the dialog inert, so until the dialog closes it cannot be clicked. It is still announced (D180): while a Psi Dialog is open, two hidden live regions inside the topmost one, or inside another library's native modal over it (D190), say each new toast and announcement. Under a PsiProvider the region is a plain landmark with no live wrappers, and the provider says each item; manual (not auto) means no light dismiss, so the click that raised the toast cannot close it. The region is click-through (pointer-events: none) and each toast takes its own clicks back. onFocusReturn reports a removed toast's hand-back, reason \"toast-removed\"; a removal after focus already went elsewhere hands nothing back (D147).",
  },
  ToastProvider: {
    keyboard: [
      { keys: "F8", behavior: "Goes to the stack (D207). focusKey changes it, or turns it off with null." },
      { keys: "Tab", behavior: "Keyboard focus in the stack pauses every auto-dismiss timer. They resume once focus has left and no pointer is over a toast." },
    ],
    notes:
      "Owns the queue, the auto-dismiss timers and the single ToastRegion (D65). A danger toast and a toast with an action have no timer: they stay until dismissed, and every toast has a dismiss button (D190). The other timers pause while the pointer is over a toast and while keyboard focus is in the stack, each by itself, and resume with the time remaining (WCAG 2.2.1); a mouse click or a tap on a toast is not keyboard focus. The limit pushes out only toasts with a timer, so no error leaves unread. A stack taller than the window scrolls (D190, D207), by wheel or by focus, and a new toast is brought into view unless the pointer or keyboard focus is in the stack. A toast replaced through its key is said again when its text changes. useToast() throws outside a provider rather than silently no-opping. announce(message, { politeness }) speaks through the same region without showing anything (D91): it renders an Announcement into the wrapper its politeness names (default polite), never a live region of its own, so the application keeps one announcer. An announcement leaves after a one-second dwell, is not removed early by a later one, and never counts against limit, so it cannot evict a visible toast. Its timer pauses with the region and is disposed by dismiss, clear() and unmount like a toast's. Remaining props (aria-label, ref, className, data-* such as data-react-aria-top-layer) are forwarded to the region element.",
  },
  Announcement: {
    keyboard: [],
    notes:
      "Not a live region: it renders no role and no aria-live, and outside a ToastRegion it announces nothing. It is visually hidden text that ToastRegion places in its polite or assertive wrapper, by the politeness prop (default polite) — for an event that must be spoken and has nothing to show. Keep one ToastRegion as the application's only announcer and put every Announcement inside it; never use an Announcement as a second one. Rendered by useToast().announce() (D91), it gets a lifetime: it leaves after a one-second dwell, a later announcement does not remove it early, and it never counts against the toast limit. Rendered by hand it is controlled like Toast and never removes itself — remove it after the same one-second dwell, not before. To announce the same text again, remove it and render it again with a new key — a live region speaks changes, and an unchanged node is not one. Not focusable, and it takes no space in the toast stack.",
  },
  PsiProvider: {
    keyboard: [],
    notes:
      "Renders no element around its children, only two visually hidden live regions after them, aria-live=\"polite\" and aria-live=\"assertive\", both aria-atomic=\"false\" (D180). Combobox, Select, Textarea, Pagination, CursorPagination, PointTooltip, the charts and the toasts speak there, and have no live region of their own; Field's error line stays its own live region, because it is on screen. While a Psi Dialog is open the two regions are inside the topmost one, because showModal() makes the rest of the page inert and inert live regions are dropped from the accessibility tree. A line is added 100ms after it was asked for, or after the last dialog opened or closed, and leaves after a second; a newer line of the same component replaces its last one. announce={false} renders no live region anywhere below it and onAnnounce gets every line, for an app with an announcer of its own; a component's own announce (liveRegion on PointTooltip) wins. Another library's native modal over an open Psi Dialog is found when a line is due, and the regions move into it (D190). With no Psi Dialog open it is not seen, nor is one in a shadow root: put a <PsiProvider announce> inside it, which has live regions of its own. The regions carry data-react-aria-top-layer, so they stay exposed under a React Aria overlay.",
  },
  Banner: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches the action and the dismiss button, in that order, when present. The banner itself is not focusable." },
      { keys: "Enter / Space", behavior: "Activates the focused action or the dismiss button." },
    ],
    notes:
      "Not a live region: it renders no role and no aria-live, so mounting a Banner announces nothing; announcing stays the application's (route the same event through a ToastRegion or an Announcement if it must be spoken). Presentational and controlled (D86): onDismiss reports and the owner disposes; Banner never removes itself. The variant's meaning is carried by a visually hidden status word (\"Success:\", \"Warning:\", \"Error:\"), never by colour and icon shape alone; the icon is aria-hidden. neutral has no status and gets no word. statusLabel replaces that word with a translated one, or drops it with null (D83). The dismiss button is named by dismissLabel (default \"Dismiss\"). When the banner is removed while it holds focus, or the focused control inside it is, focus goes back to the element focused before it; onFocusReturn sees, declines or redirects the move (D176). Below 480px of its own width the action is drawn under the message and the dismiss button stays at the top, so Tab reaches the action first. Put it first in the page content so it is met before the content it qualifies.",
  },
  InlineAlert: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches the action when present. The alert itself is not focusable." },
      { keys: "Enter / Space", behavior: "Activates the focused action." },
    ],
    notes:
      "Not a live region, and not role=\"alert\" despite its name: it renders no role and no aria-live, so mounting an InlineAlert announces nothing; announcing stays the application's (route the same event through a ToastRegion or an Announcement if it must be spoken). Presentational (D86): it holds no state and has no dismiss button. The variant's meaning is carried by a visually hidden status word (\"Success:\", \"Warning:\", \"Error:\"), never by colour, border and icon shape alone; the icon is aria-hidden. neutral has no status and gets no word. statusLabel replaces that word with a translated one, or drops it with null (D83). When the alert is removed while it holds focus, or the focused control inside it is, focus goes back to the element focused before it; onFocusReturn sees, declines or redirects the move (D176). Put a long list in a LongList, and the count of its items in the title. Place it in reading order before the content it qualifies, such as above the form it is about.",
  },
  ScrollRegion: {
    keyboard: [
      { keys: "Tab", behavior: "Always a tab stop, whether or not the content is taller than the region; draws the shared focus ring inside its edge." },
      { keys: "Arrow keys / Page Up / Page Down / Home / End", behavior: "Scroll the region while it has focus (native)." },
    ],
    notes:
      "A <div role=\"region\"> with a required name, aria-label or aria-labelledby (D176). role=\"group\" keeps the name and leaves out the landmark, for a page with many of them. Not a live region: nothing in it is announced when it appears or changes. A screen reader reads a list inside it as a list, with its item count. Say how many items there are outside the region, where it stays in view.",
  },
  LongList: {
    keyboard: [
      { keys: "Tab", behavior: "Reaches the button. While the items overflow their box, the box is a tab stop before it, with the shared focus ring inside its edge." },
      { keys: "Enter / Space", behavior: "On the button: shows every item, or only the first. Focus stays on the button." },
      { keys: "Arrow keys / Page Up / Page Down / Home / End", behavior: "Scroll the box while it has focus (native)." },
    ],
    notes:
      "A <ul> with a required name, aria-label or aria-labelledby, and a <button aria-expanded aria-controls> after it (D176). Hidden items are not rendered, so a screen reader finds only the first, and the button says how many more there are. While the open list overflows 320px, its box is a role=\"region\" and carries the name instead. Not a live region: opening it announces nothing but the button's new state. Say how many items there are in the text above, such as the alert's title. moreLabel and lessLabel take translated words.",
  },
  Skeleton: {
    keyboard: [],
    notes:
      "Not a live region: it renders no role and no aria-live, and it is always aria-hidden=\"true\", so assistive tech skips it entirely. Put aria-busy=\"true\" on the region the skeleton stands for (a table body, a card, a list) and remove it when the content arrives; that, not the skeleton, is what tells a screen reader the content is loading. Not focusable. The pulse is an opacity animation that stops under prefers-reduced-motion: reduce, because zeroing the duration of an infinite alternating animation flickers instead of stopping (D86).",
  },
  Spinner: {
    keyboard: [],
    notes:
      "Its text is the status (D184): the children, or a hidden label, \"In progress\" unless you give one. It is said politely once when the Spinner appears and again when the text changes, by the PsiProvider, or by a live region of its own without one; announce={false} leaves the text to be read but not announced. The loader is aria-hidden. There is no role=\"progressbar\", which would hide the text. The end of the task is not announced, because a Spinner cannot know how it went: announce the outcome yourself. A text that counts up is said at each change, so keep a running number outside it. Not focusable. Under prefers-reduced-motion: reduce the loader stands still, its spokes shaded so that it still reads as a turn.",
  },
  CopyButton: {
    keyboard: [
      { keys: "Enter / Space", behavior: "Copies the value to the clipboard." },
    ],
    notes:
      "Not a live region: it renders no role and no aria-live, announces nothing, and does not change its label or icon after a copy, so a screen reader hears the same button before and after. The application speaks the result: onCopy reports \"copied\" or \"failed\" (a rejected write, or no clipboard API), and the application routes that through its announcer or a Toast (D86). The label is visible text; the icon is aria-hidden and only reinforces it. In a table, where every row has one, name each with aria-label beginning with the visible label, \"Copy invoice number INV-204\" (D182): a name that does not begin so cannot be spoken by a person who says what they see, and development builds warn. Focus stays on the button.",
  },
  NumberInput: {
    keyboard: [
      { keys: "Tab", behavior: "Focuses the field; focus ring on the box. The digit grouping goes while the field has focus." },
      { keys: "Arrow Up / Arrow Down", behavior: "With step: add and take one step, stopping at max and min. Without step, and with a modifier key held: the browser's own caret movement." },
      { keys: "Page Up / Page Down", behavior: "With step: ten steps." },
      { keys: "Home / End", behavior: "Move the caret (native); they never set the minimum or maximum." },
      { keys: "Enter", behavior: "Shows a problem in the text, then submits the form as natively; a problem stops the submit." },
    ],
    notes:
      "A text input, never type=number: the mouse wheel changes nothing (D178). With step it is role=spinbutton with aria-valuenow, aria-valuetext, aria-valuemin and aria-valuemax, each only when there is one; without step it is a plain text box, because its arrow keys change nothing. The prefix and the unit are aria-hidden and are the first parts of the description, so each is read once and is not in the name; unitLabel replaces a symbol that reads badly. A prefix that is not text, such as an icon, is not read: say it in the label. An Enter that ends an Asian-language composition does nothing else, in Safari too (D210). A problem of its own sets aria-invalid once the field is left or Enter is pressed, until it is solved; with showProblem={false} it never does, and the form decides when to show the Field's error (D199). The field does not say what is wrong: put the words for onProblemChange in the Field's error. Inside a Field, id/aria-describedby/aria-invalid/required are wired as for Input. Translatable: unitLabel, problemMessage.",
  },
  Calendar: {
    keyboard: [
      { keys: "Tab", behavior: "Goes through the two month buttons to one day: the chosen one, else today." },
      { keys: "Arrow keys", behavior: "Move by a day and by a week, into the next month too. Left and Right follow the text direction." },
      { keys: "Home / End", behavior: "First and last day of the week." },
      { keys: "Page Up / Page Down", behavior: "The month before and after; with Shift, the year." },
      { keys: "Enter / Space", behavior: "Chooses the day. On a switched-off day: nothing." },
    ],
    notes:
      "role=grid, named by its month, with a row of columnheaders whose full names are read (D203). Each day is a <button role=gridcell> with the full date as its name, and after it the words of its mark. aria-selected is on the chosen day only, aria-current=date on today. A switched-off day has aria-disabled and stays reachable, so its date can be heard, and after it the reason isDateUnavailable gives (D210). A line under the days shows that reason for the day under the pointer, else for the one with the focus; it is aria-hidden, since the day says it. With aria-label or aria-labelledby the root is a named group. The month buttons say the new month politely, through the PsiProvider or a live region of its own; announce={false} drops that. The marks are the grid's description. Translatable: previousLabel, nextLabel, and the labels in marks.",
  },
  DatePicker: {
    keyboard: [
      { keys: "Tab", behavior: "The field, then its calendar button. The clear button is not a tab stop." },
      { keys: "Alt+Arrow Down", behavior: "In the field: opens the calendar, with the focus on the chosen day, else today." },
      { keys: "Enter", behavior: "In the field: shows a problem in the text, then submits the form as natively. On a day: chooses it and closes the calendar; with time the calendar stays, with the focus on the day. In the panel's time: takes it and closes the calendar." },
      { keys: "Esc", behavior: "Closes the calendar and changes nothing; with time, what is half typed in the panel goes. A Dialog around it closes on the next Escape." },
      { keys: "Tab in the calendar", behavior: "With time: from the days to the time, then to Done." },
      { keys: "In the calendar", behavior: "As in Calendar." },
    ],
    notes:
      "A text input, and a button that opens a non-modal role=dialog with the Calendar in it (D203). The button and the dialog are named \"Choose date\" and the field's name; the button's description is the chosen date in full, so choosing a day, which hands the focus back to the button, is heard. The placeholder shows the form of a date and is not the only place to say it: put an unusual one in the Field's description. A problem of its own sets aria-invalid once the field is left or Enter is pressed, until it is solved; put the words for onProblemChange in the Field's error. With presets the buttons follow the field in the tab order and keep the focus when pressed; what they set is said once, through the PsiProvider, or a polite live region of the field's own without one (D210). An Enter that ends an Asian-language composition does nothing else, in Safari too. Inside a Field, id/aria-describedby/aria-invalid/required are wired as for Input. Translatable: openLabel, clearLabel, timeLabel, doneLabel, problemMessage, and the labels in presets.",
  },
  DateRangePicker: {
    keyboard: [
      { keys: "Tab", behavior: "The start, the end, then the calendar button." },
      { keys: "Alt+Arrow Down", behavior: "In either field: opens the calendar." },
      { keys: "Enter / Space", behavior: "On a day: the first press is one end, the second the other, in either order, and closes the calendar; with time the calendar stays, with the focus on the day." },
      { keys: "Esc", behavior: "Closes the calendar and keeps the range there was; with time, what is half typed in the panel goes." },
      { keys: "Tab in the calendar", behavior: "With time: from the days to the start's time, the end's time, then to Done. Enter in a time takes it and closes the calendar." },
      { keys: "In the calendar", behavior: "As in Calendar." },
    ],
    notes:
      "role=group around two text inputs named startLabel and endLabel, and one calendar button (D203). Name the group with a Field's label, aria-label or aria-labelledby; in a group Field the fieldset names it. The grid has aria-multiselectable, every day of the range aria-selected, and its first and last day say which they are. The line that asks for the start or the end is the grid's description, and a change of it is announced. A problem marks the field it is in, \"reversed\" the end. Quick choices are as on DatePicker (D210). Translatable: startLabel, endLabel, startTimeLabel, endTimeLabel, doneLabel, startHint, endHint, openLabel, clearLabel, problemMessage, and the labels in presets.",
  },
  FileInput: {
    keyboard: [{ keys: "Enter / Space", behavior: "Opens the browser's file picker. One tab stop: the native input." }],
    notes:
      "A native <input type=file> covers the box (D158). Its name is the Field's label followed by the segment's text. The browser exposes the chosen file's name, or its own words for no file in its own language, so the name shown in the box is aria-hidden. When the box shows a name the native input does not hold, such as a saved file's, that name is the input's description, while its value still says there is no file. An aria-label replaces the whole name, the segment's words included. Inside a Field, id/aria-describedby/aria-invalid/required are wired as for Input.",
  },
  FileTrigger: {
    keyboard: [{ keys: "Enter / Space", behavior: "Opens the browser's file picker." }],
    notes:
      "One tab stop: the Button. The native input is hidden and joins no form's data (D158). It announces nothing: the application reports what became of the file.",
  },
  Price: {
    keyboard: [],
    notes:
      "A <span> with no role and no aria-live (D223): a wall of prices that spoke would never stop. The drawn pieces are aria-hidden, beside psi-sr-only text with the whole number in the locale's notation, then \"up\" or \"down\", then \"out of date\"; a missing price says \"No price\". The words come from PsiProvider's words.Price. In a Button it joins the name; when it changes often, give the button an aria-label and name the Price's id in aria-describedby, so the name stays. The triangle, the dashed line and the words say what the colours do.",
  },
  RollingFigure: {
    keyboard: [],
    notes:
      "A <span> with no role and no aria-live (D233): a number that changes announces nothing by itself. The number is ordinary text, and the new one is in it as soon as value changes, so a screen reader, a copy, a search in the page and a print never get the old one or one in between. The turning digits are drawn over it, aria-hidden and not selectable, and are gone when they have arrived. Under prefers-reduced-motion nothing is drawn: the number changes at once. To say a change the person asked for, call announce from useAnnouncer in the handler that makes it, with a sentence such as \"Total is now €882.00\". For a value that settles after several presses, say it once, when the presses have stopped.",
  },
  Count: {
    keyboard: [],
    notes:
      "A <span> with no role and no aria-live (D124): a count that changes announces nothing on its own; an app's own announcer speaks a change. Its visible text joins the name of the link or button it sits in (\"Cards 238\", \"Cards 999+\"). label replaces the number for a screen reader (the number becomes aria-hidden, the label psi-sr-only): start it with the number shown. The attention tone is a pill in medium weight, never colour alone, but the tone itself is visual, so an attention count should carry a label.",
  },
  Meter: {
    keyboard: [],
    notes:
      "Not focusable: it reports a value, it is not a control. The root is role=\"meter\", named by the label (aria-labelledby), with aria-valuemin 0, aria-valuemax max, aria-valuenow clamped to the range and aria-valuetext valueText, so an over-limit value still reads true (\"€540 of €500\"). The meter's children are presentational, so the label and valueText are read once. The bar is aria-hidden. With a max that is not finite and above 0, or a value that is not finite, it is no meter: development builds warn, the bar is empty, and the label and valueText read as text. The level shows as colour and in the text; say the limit in valueText so it never rests on colour (WCAG 1.4.1).",
  },
  SkipLink: {
    keyboard: [
      { keys: "Tab", behavior: "Takes focus and becomes visible at the inline-start top corner, drawing the shared focus ring. Put it first in the document so it is the first tab stop." },
      { keys: "Enter", behavior: "Follows the fragment href: focus moves to the target, and the next Tab continues from inside it." },
    ],
    notes:
      "A native anchor, visually hidden until it is focused (:focus-visible) and with no script (D88). Fragment navigation moves focus only to a focusable target, so the element named by href must be focusable: tabIndex={-1} is enough, and AppShell's main has it. A modal Dialog makes the link inert, so it never needs to beat one. A ToastRegion is on the native top layer and paints over the focused link whatever its z-index: do not place one at top-start in an app with a skip link.",
  },
  Link: {
    keyboard: [
      { keys: "Tab", behavior: "Takes focus like any link and draws the shared focus ring (:focus-visible)." },
      { keys: "Enter", behavior: "Follows the link. Your router's own link handles it when you pass one as the child." },
    ],
    notes:
      "A native anchor (D119), either the one Link renders from href or your router's link passed as the only child. Underlined at rest, so it is never told from the text around it by colour alone (WCAG 1.4.1): the accent scores about 2:1 against body text. current sets aria-current=\"page\", drawn as medium-weight text with no underline. Psi adds no target or rel and no new-tab marker; if a link opens a new tab, say so in its text.",
  },
  NavTree: {
    keyboard: [
      { keys: "Tab / Shift+Tab", behavior: "Moves through the group buttons and the links of open groups in document order. There is no roving focus and no arrow-key model: it is a list of links, not a menu or a tree widget." },
    ],
    notes:
      "A native <nav> around a <ul>, named by the required aria-label (an app has more than one navigation landmark). No role=\"menu\" or role=\"tree\" is used (D88). Router-agnostic: the consumer passes its router's link inside each NavItem.",
  },
  NavGroup: {
    keyboard: [
      { keys: "Enter / Space", behavior: "Activates the group's native button, which asks the parent to open or close the group through onOpenChange." },
    ],
    notes:
      "Controlled-only: open and onOpenChange are required and the group never changes its own state. Renders a <button type=\"button\"> with aria-expanded and aria-controls naming its <ul>, which carries `hidden` when closed, so the links leave the layout and the accessibility tree while aria-controls still resolves. In an AppShell's rail no group's entries are drawn, so there every group is aria-expanded=\"false\" with a hidden list, whatever open is (D192). The chevron is aria-hidden and turns on a duration token; the label and aria-expanded carry the meaning. An icon (D124) sits before the label in an aria-hidden span; the label stays the button's name, and the icon stays when the group is closed. A count (D204) joins the name (\"Reports 12\"), open or closed; it is not a live region.",
  },
  NavItem: {
    keyboard: [
      { keys: "Enter", behavior: "Follows the link inside it (native anchor behavior); the link is the consumer's router link." },
    ],
    notes:
      "An <li> that styles the one anchor inside it. Router apps pass their own link as the child; current clones it with aria-current=\"page\" (D93), and without current the child keeps its own aria-current; with href the NavItem renders the anchor itself (for plain links and presets) and current sets aria-current=\"page\" on it. The current page is marked by weight, a raised surface and an inline-start bar, never by colour alone, and the focus ring is drawn inset on the anchor. icon and count (D124) go inside the link: icon (aria-hidden), label, count. The count's text joins the link's name (\"Cards 238\"), or its label does; it is not a live region. A router link is cloned to hold them, and its label must be its children: with an icon set and a child link that has no children (its label passed as a prop such as label= or title=), development warns to pass the label as children. A child that is not one link element gets neither, with a development warning. A router link whose children is a function keeps it: NavItem wraps the function so its result becomes the label.",
  },
  Breadcrumb: {
    keyboard: [
      { keys: "Tab / Shift+Tab", behavior: "Moves through the links that show, and the \"…\" button in the place of those that do not. There are no arrow keys: it is a list of links." },
      { keys: "Enter / Space on \"…\"", behavior: "Opens a Menu with the levels that had no room, as links." },
    ],
    notes:
      "A <nav> named \"Breadcrumb\" (aria-label, or words.Breadcrumb on PsiProvider) around an <ol> (D204). Separators are aria-hidden. Levels that do not fit stay in the list with `hidden`, so a screen reader reads what is shown: the button says how many it holds (\"Show 3 more levels\", moreLabel). When a level with focus moves behind the button, focus goes to the button; when the button goes, to the first level that came back. A row is at least 24px high.",
  },
  BreadcrumbItem: {
    keyboard: [{ keys: "Enter", behavior: "Follows the link (native anchor behavior)." }],
    notes:
      "An <li> around one link (href, or your router's link as the only child), or around text for a level that has no page. current sets aria-current=\"page\" on either. icon (D213) is aria-hidden and drawn before the name, inside the link; the name alone is read, and the \"…\" menu shows it alone. The current page's name is cut with an ellipsis when the row is too narrow for it; its full text stays in the page for assistive tech, and belongs in the page's heading for everyone.",
  },
  AppShell: {
    keyboard: [
      { keys: "Tab", behavior: "The first stop is the skip link (when given), then the header, the sidebar's links and buttons, and the links of main, in document order. The shell adds no stop of its own: main has tabIndex={-1}." },
      { keys: "Enter (on the skip link)", behavior: "Follows the fragment href: focus moves to main, drawing the shared focus ring inside its box, and the next Tab continues from main's first link." },
      { keys: "F6 / Shift+F6", behavior: "Or the key in focusKey, with and without Shift; null turns both off, and a key that types a character does nothing where someone types (D213). Moves focus to the next or previous region: the header, the sidebar when shown, then main, or, when main holds SplitPanes, each leaf SplitPane (one that holds no Split) in its place. Wraps around. From focus outside them all, such as the handle of a Split, it goes to the next one in the document. A region that is inert or not visible is passed over. The header and the sidebar say \"Header\" and \"Sidebar\" (headerLabel and sidebarLabel, or words.AppShell for the whole app; D207, D225). Does nothing while a modal dialog is open (D192), in an open shadow root too, or while the sidebar lies over the page (D188). On a Mac keyboard F6 may need Fn." },
      { keys: "Esc", behavior: "While the sidebar lies over the page (sidebarNarrow=\"overlay\", window narrower than 960px), asks to close it: onSidebarOpenChange(false). An open Dialog, Menu or hint takes the key first. In a rail, hides the hint (D188)." },
      { keys: "Enter / Space (on a group in the rail)", behavior: "Opens the sidebar with that group open; focus stays on the group (D188)." },
    ],
    notes:
      "A grid filling the viewport: the header sits in a row of its own and main is its own scroller, so nothing scrolls under the header and a focused element is never obscured by it (WCAG 2.2 Focus Not Obscured) without scroll-padding on the document, which does nothing here (D88). A sticky Table header inside main is the exception: set scroll-padding on main itself for it (D181). So are stickyBanner's banners: the shell gives main a scroll-padding of their height, and lets them scroll away when they are taller than half of main (D213). A sticky Table header stops right under them (D225); a row can still take focus under that header, so put a table with links in its rows in a TableContainer. The shell cuts what goes past its bottom edge, so visually hidden text far down main or the sidebar does not make the document scroll; anything an app hides itself that takes focus needs a positioned parent, or focus does not scroll main to it (D213). main carries id={mainId} and tabIndex={-1}, the skip link's target. A closed sidebar is `hidden` (under sidebarMotion=\"slide\" `visibility: hidden`, and `inert` once the close ends), so it leaves the layout and the accessibility tree while its id stays in the DOM for a toggle's aria-controls; the toggle's aria-expanded and sidebarOpen are wired by the consumer, since the shell is controlled and stores nothing. The sidebar is a div, not an aside: the NavTree inside is already the navigation landmark. It and the header wrapper are named groups, not landmarks, so F6 has a name to say (D207). frameTheme (D185) sets data-psi-theme on the header, the sidebar and an element behind them that holds the skip link, so every focus ring on the frame is that theme's and shows on its colour. sidebarTheme sets data-psi-theme on the sidebar alone, so its tokens re-resolve under that theme in a page that keeps its own; the sidebar paints --psi-bg-primary itself. sidebarNarrow=\"overlay\" (D188) makes an open sidebar modal in a window narrower than 960px: the skip link, the header and main are inert, focus moves to the sidebar's first control, and goes back to the toggle when it closes. It has no role=dialog, because the NavTree in it is already a named landmark. The scrim is a button named \"Close sidebar\" (words.AppShell.closeSidebarLabel) outside the tab order, for a touch screen reader, which has no Escape. sidebarCollapse=\"rail\" (D188) keeps every top-level entry in the tab order with its name; the text is transparent, not removed, and the hint that shows it is aria-hidden because it repeats the name. Do not place a ToastRegion at top-start in an app with a skip link. main's rounded corner (--psi-app-shell-main-radius, D110) keeps the skip link's ring: the inset outline follows the curve, measured in Chromium in LTR and RTL. A `banner` renders inside main, before the page, so its action is a tab stop there; Banner is not a live region, so showing one announces nothing (D113). onFocusReturn reports the sidebar's hand-back, reason \"sidebar-close\" (D147).",
  },
  AppShellBanner: {
    keyboard: [],
    notes:
      "Renders its content into the AppShell's banner slot, inside main and before the page (D185), so a banner's action is a tab stop ahead of the page's own, wherever in the page the part is rendered. Not a live region: showing one announces nothing. Outside an AppShell, and in server-rendered HTML, the content stands where it is rendered. When React takes over server-rendered HTML the content is made again in the slot, so focus inside it is lost.",
  },
  Split: {
    keyboard: [
      { keys: "Tab", behavior: "The handle is one tab stop, between the two panes' content." },
      { keys: "Left / Right (side by side), Up / Down (stacked)", behavior: "Moves the handle by 2%, by 10% with Shift. In a right-to-left page the arrows follow the screen." },
      { keys: "Home / End", behavior: "Moves the handle to its lowest or highest value, a collapsed end included." },
      { keys: "Enter", behavior: "Collapses the collapsible pane (the first when both are), and restores the one that is collapsed, to the last size it had open, however it was collapsed, held within the panes' minimums. After a drag that is the size from before the drag (D192)." },
    ],
    accessibleName: { oneOf: ["label", "aria-labelledby"] },
    notes:
      "Requires an accessible name: label or aria-labelledby. The handle is role=separator on the ARIA window-splitter pattern (D171): aria-controls names the first pane, aria-orientation is the line's (vertical for side-by-side panes), and aria-valuenow is the first pane's whole percent, with aria-valuetext \"55%\" or \"Collapsed\", which valueText replaces (words.Split on PsiProvider for a whole app, D192). A collapsed pane is hidden; if focus was inside it, focus moves to the handle. Pointer drag works on the handle only. A size you pass that is below half a collapsible pane's minimum collapses it, as a drag to that point would. Dragging has the keyboard as its alternative but no single-pointer one built in (WCAG 2.5.7): an app that needs one adds a control that sets size, such as a button that collapses a pane. groupLabel makes the whole a named group (D207); without it the root has no role.",
  },
  SplitPane: {
    keyboard: [{ keys: "F6 / Shift+F6 (in an AppShell)", behavior: "Each leaf pane, one that holds no Split, is a stop, named or not; focus lands on the pane. On a Mac keyboard F6 may need Fn." }],
    notes:
      "A <section> named by label, aria-label or aria-labelledby, so a named pane is a region landmark, with tabIndex=-1: a focus target, not a tab stop (D171). A pane that holds a Split is a frame: it is no F6 stop because it holds a Split, and left unnamed it has no landmark role. Collapsed, a pane is hidden, and stays out of the layout under a class of yours that sets display.",
  },
  Tabs: {
    keyboard: [
      { keys: "Tab", behavior: "Enters the tab list at its selected tab (one stop for the whole list), then moves on to the active panel. When value matches no tab, the first enabled tab holds the stop (the first tab if all are disabled) and none is selected; a selected disabled tab keeps the stop (D93)." },
    ],
    notes:
      "Controlled-only (D67): value and onValueChange are required and Tabs never selects itself. Tab and TabPanel pair by string value, not index, so their source order need not match. Every panel renders and unselected ones carry `hidden`, so aria-controls always resolves and panel DOM state survives a switch. handleRef gives focusTab(value), for an error summary that sends focus to the tab holding the field: it moves focus and the tab stop, scrolls the tab into view and selects nothing (D182). A set inside another set's panel follows its own orientation, for its keys and its looks.",
  },
  TabList: {
    keyboard: [
      { keys: "Arrow Left / Arrow Right", behavior: "Horizontal orientation: moves to the previous/next tab, wrapping at both ends; right to left, Left is next (D191). Selection follows focus (automatic activation), except onto a disabled tab, which takes focus and the tab stop but not the selection (D131)." },
      { keys: "Arrow Up / Arrow Down", behavior: "Vertical orientation: the same, on the block axis. The cross-axis arrows are ignored rather than swallowed." },
      { keys: "Home / End", behavior: "Jumps to the first or last tab, disabled or not." },
    ],
    accessibleName: { oneOf: ["aria-label"] },
    notes:
      "Renders role=\"tablist\" with aria-orientation. Requires an accessible name — pass aria-label, which is promoted onto its own props interface (D60) so the manifest shows it. Owns the roving tabindex: exactly one tab is in the page tab order at a time. A horizontal list that does not fit scrolls sideways in one row and never wraps (D182): the selected tab and the focused tab are scrolled into view, and an edge with more tabs behind it fades. An arrow at that edge scrolls to them: `>` while tabs are hidden at the end, `<`, back to the start, once the end is reached. It is a plain element beside the tablist with aria-hidden, for the pointer only; it takes no focus and changes no selection. The list then takes tabindex=\"-1\", so the scroll area is not a second tab stop; the arrow keys already reach every tab.",
  },
  Tab: {
    keyboard: [{ keys: "Enter / Space", behavior: "Selects the tab; arrow keys already select on focus. A tab that is a link does the same (D204)." }],
    notes:
      "Renders a real <button> with role=\"tab\", aria-selected and aria-controls. disabled sets aria-disabled (not the disabled attribute) so the tab stays focusable and discoverable: the arrow keys reach it (D131), and it is refused for selection — the same choice MenuItem made (D53). With href, or your router's link as the only child, it is an <a role=\"tab\"> (D204): a plain press selects and does not follow the link; one with Ctrl, Cmd, Shift or the middle button is the browser's and selects nothing. A count joins the tab's name (\"Blocked 4\").",
  },
  TabPanel: {
    keyboard: [
      { keys: "Tab", behavior: "Goes to the first control in the panel. A panel without one is a tab stop itself (tabIndex=0), so its text is still reachable (D204)." },
    ],
    notes:
      "Renders role=\"tabpanel\" with aria-labelledby pointing back at its tab. Unselected panels stay in the DOM with `hidden`; with lazy, empty until they are first selected (D204). Its content does not see its Tabs (D132): a panel renders its children under an empty TabsContext, so a Tab, TabList or SegmentedControl in a panel never wires itself to the outer tab set.",
  },
  TabsBar: {
    keyboard: [],
    notes:
      "A plain <div> with no role and no tab stop (D165): the tab list inside it keeps its own keys and its one tab stop (D93). It sits outside every TabPanel, so the list reads its Tabs. Hold one tab list in a bar; check cannot count it, since the bar's slot takes any content. Horizontal Tabs only: in a vertical set, development builds warn and it renders as a plain block.",
  },
  SegmentedControl: {
    keyboard: [
      { keys: "Tab", behavior: "Enters the control at its selected segment (one stop for the whole control), then leaves it. When value matches no segment, the first enabled segment holds the stop and none is selected; a selected disabled segment keeps the stop (D93)." },
      { keys: "Arrow Right / Arrow Left", behavior: "Moves to the next/previous segment, wrapping at both ends, and selects it; right to left, Left is next (D191). On its own (a radio group) a disabled segment is skipped, as native radios do; inside Tabs it takes focus but not the selection, as a disabled Tab does (D131)." },
      { keys: "Arrow Down / Arrow Up", behavior: "On its own (a radio group): the same as Right/Left, as in the APG radio group. Inside Tabs (a tab list): ignored, as in a horizontal TabList." },
      { keys: "Home / End", behavior: "Jumps to the first or last segment (the first or last enabled one in a radio group) and selects it unless it is disabled." },
    ],
    notes:
      "Two roles, told apart by value (D132). With value and onValueChange it is role=\"radiogroup\", for a setting that applies at once, wherever it renders. Without them, inside Tabs (outside its TabPanels) it is the role=\"tablist\" (aria-orientation=\"horizontal\"), in place of TabList, and Tabs owns the value; anywhere else that throws. Requires an accessible name: aria-label or aria-labelledby. It submits nothing; a form value is a RadioGroup. As a radio group it takes a Field's label (which wins over its aria-label), message, aria-invalid and aria-required, and as a Select also the Field's id, so that it is named once, by the <label for> (D191); in a group Field it takes aria-invalid only; as a tab list it takes nothing from a Field. The selected segment shows by the accent tint, the accent label and a 1px inset ring that clears 3:1, so never by colour alone; in forced colours it paints Highlight. With overflow=\"select\" (D170), a radio group whose labels no longer fit its container becomes a native Select of the same options, value and accessible name, and comes back when they fit; focus inside the control follows it across the switch. Inside Tabs it truncates instead: a Select cannot stand in for a tab list.",
    accessibleName: { oneOf: ["aria-label", "aria-labelledby"] },
  },
  Segment: {
    keyboard: [{ keys: "Enter / Space", behavior: "Selects the segment (native button behavior); the arrow keys already select on focus." }],
    notes:
      "A <button type=\"button\">: role=\"radio\" with aria-checked on its own, role=\"tab\" with aria-selected and aria-controls (naming the TabPanel of the same value) inside Tabs (D132). disabled sets aria-disabled, not the disabled attribute, so it stays discoverable and a click does nothing; the arrows skip it in a radio group and reach it, without selecting it, in a tab list (D131). The label is the accessible name; it truncates visually when the control is narrower than its labels but stays whole in the DOM. count (D213) goes after it, joins the name (\"Blocked 4\", or the Count's label) and is never cut; it is not a live region. While overflow=\"select\" shows a Select, the option says it too.",
  },
};
