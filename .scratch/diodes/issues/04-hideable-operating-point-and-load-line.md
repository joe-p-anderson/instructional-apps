# 04: Hideable operating point and load line

**What to build:** Two Controls that an Activity can hide or show:

- **The operating point** (the marked point and its V_d, I_d and V_R read-outs) as a Revealable layer, so a Task can ask students to read the intersection off the grid and then reveal it.
- **Load line visibility,** which hides the load line, its handles and the circuit Controls, for "diode alone" Tasks.

See [spec](../spec.md): Load line Mode, Tool and Modes, and the glossary's Revealable layer.

**Blocked by:** 01.

**Status:** resolved

- [x] Hiding the operating-point layer hides both its drawing and its read-outs. The State keeps publishing V_d, I_d and V_R.
- [x] Hiding load line visibility hides the line, the handles (once ticket 03 lands) and the V_in and R Controls. Only the diode curve and its model Controls remain. (Handles: `loadShown()` in modes/loadline.js is what anything drawn with the line checks; the handles are wired to it when ticket 03 merges.)
- [x] Both Controls work in a Task's hide and show lists. In Standalone, both are shown by default.
- [x] A runner-core unit test with `stubTool` checks a Task that hides the layer followed by a Task that shows it.
