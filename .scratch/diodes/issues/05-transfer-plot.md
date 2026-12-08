# 05: Transfer plot built by visiting V_in

**What to build:** A second Display in the Load line Mode, beside the I–V plot: V_R against V_in.

- **Dots:** each V_in the student visits leaves a dot at (V_in, V_R), so students build the transfer curve one load line at a time.
- **Full curve:** a toggle draws the complete curve.
- **Clear:** a button removes the dots. The dots are also cleared when R, the model or a model parameter changes.

See [spec](../spec.md): Load line Mode, The diode engine (transfer curve).

**Blocked by:** 02.

**Status:** resolved

- [x] node:test unit tests check:
  - the ideal transfer curve is zero in the dead zone and has slope 1 above the knee;
  - the Shockley curve is monotonic and stays within a small band of the ideal curve when V_on is near the knee.
- [x] The dots are recorded at the V_in values the student settles on, not every intermediate value of a drag. The implementer decides the sampling rule and documents it.
- [x] The State publishes the number of transfer dots, for Conditions such as "dots ≥ 8".
- [x] Both plots fit together within display-fit.
- [x] A Playwright test checks that visiting several V_in values adds dots, that changing R clears them, and that the full-curve toggle draws the curve.

## Comments

**Dot sampling rule** (also in the header of `tools/diodes/modes/loadline.js`): a V_in counts as
visited once it has rested for `SETTLE_MS` = 400 ms with no pointer held down in the Mode. A drag of
the V_in slider or the V-axis intercept handle therefore leaves one dot, where it is let go; a run of
arrow-key steps leaves one dot where the keys stop; a typed value leaves one dot. A V_in within half
a slider step (0.005 V) of an existing dot adds none. The starting V_in (Setup or restore) is not a
visit. The dots are cleared when R, the diode model or any of its parameters change, and by the
"Clear dots" button. Each dot stores only its V_in; its V_R is the operating point's, computed when
drawn.

**Ids for Activities (ticket 09):** State key `transfer_dots` (number of dots, e.g. a Condition
`transfer_dots >= 8`); Display `transfer` (toScreen(V_in in V, V_R in V)); Controls `fullCurve`
(toggle "Show full curve", unticked by default, also in `LAYERS.loadline` so a Task can hide it) and
`clearDots` (button "Clear dots"). serialize() now carries `dots` (the visited V_in values).
The transfer plot and its Controls hide with the `loadLine` layer.

Engine: `transferCurve(R, model, { vMin, vMax, samples = 241 }) -> [{ vin, vr }]` (the ideal
model's knee at V_on is added as a sample).
