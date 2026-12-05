# 03: Draggable intercept handles

**What to build:** In the Load line Mode, students set the circuit by dragging the load line itself:

- **The V-axis intercept handle** sets V_in.
- **The I-axis intercept handle** sets V_in/R, and so R. It is clamped to R's range.

The handles and the V_in and R sliders stay in sync both ways. Use the framework UI kit's handle (prior art: the Phasors and Least-squares handles).

See [spec](../spec.md): Load line Mode, Tool and Modes.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] Dragging the V-axis handle changes the V_in slider and State; moving the slider moves the handle.
- [ ] Dragging the I-axis handle changes R, kept within 100 Ω to 1 kΩ; moving the R slider moves the handle.
- [ ] The handles are keyboard-operable, like the UI kit's other handles.
- [ ] A Task's hide list can hide the handles along with their sliders.
- [ ] A Playwright test covers dragging each handle and checking the synced slider and State.
