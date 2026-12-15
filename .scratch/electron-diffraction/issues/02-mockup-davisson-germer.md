# 02: Mockup: Davisson–Germer Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the Davisson–Germer Mode looks and behaves before it is built. Start from the spec's wireframe "Mockup 1: Davisson–Germer". Physics can be rough, but the lobe should follow sin φ = λ/D and be strongest near 54 V. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The apparatus shows the gun, the nickel crystal and a collector arm that drags from 20° to 90°.
- [x] The voltage runs 20–100 V, with a live, slightly noisy current.
- [x] The polar trace draws as the arm moves, and Sweep draws a whole trace.
- [x] Record adds a row to a readings table.
- [x] Every variant in the spec's open-points table can be switched on the page: trace placement, earlier voltages, meter and table placement.
- [x] The instructor can judge the noise level, the Sweep's duration, and how easily the lobes at 44 V and 65 V are found.
- [x] The page is checked at laptop size and on a narrow screen.
- [x] The prototype is committed on its own branch, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match.

## Answer

**Approved (2026-12-15).** Branch `prototype/electron-diffraction-davisson-germer`, commit `a4eee6a`. The spec's Davisson–Germer sections and tickets 05, 06 and 10 are updated to match.

- **Polar trace:** removed, with no azimuth plot in its place. Students work from the needle, take their own readings and plot the CSV. The trace-placement and earlier-voltages variants were judged on the first commit, `dce05bd`, and then taken out.
- **Meter:** needle only, no number. The needle pushes a maximum pointer that stays at the highest value, so a sweep shows what to look for when scanning back by hand. Reset max, or starting a sweep, brings it back.
- **Sweep:** 2.5 s, between two stops that can be typed or dragged on the angle scale. A full-range sweep at 54 V reads about 10% low because the needle lags; narrowing the stops fixes it.
- **Noise:** 1%.
- **Readings table:** in a Display tab. Students type the current they read. Each reading also carries the azimuth.
- **Azimuth:** Sweep azimuth added. Standalone only, so the Activity hides it and the azimuth column.
- **Layer waves:** a window in the Display that can be minimized. Open in Standalone mode, minimized at the start in the Activity.
- **Voltage:** 20–110 V instead of 20–100 V, to take in the layers' second maximum near 105 V.
- **44 V and 65 V:** left weak, about 0.9 and 1.0 on the dial against 3.9 at 54 V. A ×5 range switch is the fallback if students struggle.
- **Screen sizes:** checked at 1280 × 800 and 390 × 812.
