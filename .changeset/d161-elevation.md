---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Elevation: three shadow levels, `--psi-shadow-raised`, `--psi-shadow-overlay` and `--psi-shadow-modal`, built from three theme colours (`--psi-shadow-key`, `--psi-shadow-ambient` and `--psi-shadow-highlight`, the lit edge) and one light for the page. `--psi-light-x` and `--psi-light-y` default to 0.5 and 1, so shadows fall down and a little to the right and the top and left edges are lit; set both on `:root` to move the light. Menu, the Combobox popup, Toast and Tooltip take the overlay level, Dialog the modal one, and Panel, Switch's thumb and a Card with `hoverLift` (on hover) the raised one, each through its own token, such as `--psi-menu-shadow`. Every border stays. These components look different: each gains a shadow and a lit edge. `ui-sdk.css` maps `--ui-shadow` to the overlay level. The DTCG output carries the levels as shadow tokens. (D161)
