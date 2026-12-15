# 05: The nickel lobe

Spec: [spec.md](../spec.md)

**What to build:** A student opens the new Electron Diffraction Tool from the site, finds the Davisson–Germer Mode, sets the voltage, swings the collector and finds the diffracted lobe from a needle meter: it appears, moves inward and peaks near 54 V, and again near 105 V. Sweep swings the arm between two stops while the meter keeps the highest value reached. In Standalone mode the nickel azimuth can also be turned. The layout follows [ticket 02's verdict](02-mockup-davisson-germer.md).

**Blocked by:** 02 (Mockup: Davisson–Germer Mode)

**Status:** ready-for-agent

- [ ] The Tool loads in Standalone mode with the Davisson–Germer Mode, using the `side` Panel layout, and appears in the tool list, site index and README under PHY 2300.
- [ ] The collector angle can be set by dragging the arm or by its Control, from 20° to 90°. The voltage runs 20–110 V.
- [ ] The current is shown only by a needle, with 1% noise. There is no number and no plot of current against angle.
- [ ] The needle pushes a maximum pointer that stays at the highest value. Reset max and the start of a sweep bring it back.
- [ ] Sweep takes 2.5 s between its stops, waits for the needle at the first one, and records nothing. The stops can be typed or dragged on the angle scale.
- [ ] In Standalone mode, Sweep azimuth turns the crystal once around in 5 s.
- [ ] The layer waves show in a window that can be minimized, computed from the engine's own layer sum. It starts open in Standalone mode.
- [ ] The second set of surface rows (D/√3, above about 98 V, 30° in azimuth from the first) is included, or the choice to leave it out is noted under Comments.
- [ ] The page gives D = 0.215 nm and never shows λ.
- [ ] Engine tests: λ is 0.167 nm at 54 V, and at 200 kV is 2.51 pm relativistic and 2.74 pm Newtonian.
- [ ] Engine tests: no lobe below about 32 V, and the current's maximum is within 1° of arcsin(λ/D) at 44, 54 and 65 V with the background included.
- [ ] Engine tests: strength peaks at 54 ± 1 V at the preset azimuth and again between 100 and 110 V, the pattern repeats every 120° and not every 60°, and the lobes at 44 V and 65 V stand clear of the noise.
- [ ] The engine includes the layer stacking shift and the inner potential. Neither is named on the page.
- [ ] Nickel's inner potential and azimuth behaviour are checked against a LEED reference, and the source is noted under Comments. If it disagrees with the model, say so there before changing the spec.
- [ ] State publishes the voltage, collector angle, azimuth, sweep stops and current, and a share link restores the Setup.
- [ ] **Flake** and **Collector reading** are added to the glossary.
- [ ] A thin e2e test loads the Mode, and the Tool joins the display-fit list.
