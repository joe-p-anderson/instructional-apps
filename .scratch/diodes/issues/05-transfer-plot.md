# 05: Transfer plot built by visiting V_in

**What to build:** A second Display in the Load line Mode, beside the I–V plot: V_R against V_in.

- **Dots:** each V_in the student visits leaves a dot at (V_in, V_R), so students build the transfer curve one load line at a time.
- **Full curve:** a toggle draws the complete curve.
- **Clear:** a button removes the dots. The dots are also cleared when R, the model or a model parameter changes.

See [spec](../spec.md): Load line Mode, The diode engine (transfer curve).

**Blocked by:** 02.

**Status:** ready-for-agent

- [ ] node:test unit tests check:
  - the ideal transfer curve is zero in the dead zone and has slope 1 above the knee;
  - the Shockley curve is monotonic and stays within a small band of the ideal curve when V_on is near the knee.
- [ ] The dots are recorded at the V_in values the student settles on, not every intermediate value of a drag. The implementer decides the sampling rule and documents it.
- [ ] The State publishes the number of transfer dots, for Conditions such as "dots ≥ 8".
- [ ] Both plots fit together within display-fit.
- [ ] A Playwright test checks that visiting several V_in values adds dots, that changing R clears them, and that the full-curve toggle draws the curve.
