# 05: The nickel lobe

Spec: [spec.md](../spec.md)

**What to build:** A student opens the new Electron Diffraction Tool from the site, finds the Davisson–Germer Mode, sets the voltage, swings the collector and finds the diffracted lobe from a needle meter: it appears, moves inward and peaks near 54 V, and again near 105 V. Sweep swings the arm between two stops while the meter keeps the highest value reached. In Standalone mode the nickel azimuth can also be turned. The layout follows [ticket 02's verdict](02-mockup-davisson-germer.md).

**Blocked by:** 02 (Mockup: Davisson–Germer Mode)

**Status:** resolved

- [x] The Tool loads in Standalone mode with the Davisson–Germer Mode, using the `side` Panel layout, and appears in the tool list, site index and README under PHY 2300.
- [x] The collector angle can be set by dragging the arm or by its Control, from 20° to 90°. The voltage runs 20–110 V.
- [x] The current is shown only by a needle, with 1% noise. There is no number and no plot of current against angle.
- [x] The needle pushes a maximum pointer that stays at the highest value. Reset max and the start of a sweep bring it back.
- [x] Sweep takes 2.5 s between its stops, waits for the needle at the first one, and records nothing. The stops can be typed or dragged on the angle scale.
- [x] In Standalone mode, Sweep azimuth turns the crystal once around in 5 s.
- [x] The layer waves show in a window that can be minimized, computed from the engine's own layer sum. It starts open in Standalone mode.
- [x] The second set of surface rows (D/√3, above about 98 V, 30° in azimuth from the first) is included, or the choice to leave it out is noted under Comments.
- [x] The page gives D = 0.215 nm and never shows λ.
- [x] Engine tests: λ is 0.167 nm at 54 V, and at 200 kV is 2.51 pm relativistic and 2.74 pm Newtonian.
- [x] Engine tests: no lobe below about 32 V, and the current's maximum is within 1° of arcsin(λ/D) at 44, 54 and 65 V with the background included.
- [x] Engine tests: strength peaks at 54 ± 1 V at the preset azimuth and again between 100 and 110 V, the pattern repeats every 120° and not every 60°, and the lobes at 44 V and 65 V stand clear of the noise.
- [x] The engine includes the layer stacking shift and the inner potential. Neither is named on the page.
- [x] Nickel's inner potential and azimuth behaviour are checked against a LEED reference, and the source is noted under Comments. If it disagrees with the model, say so there before changing the spec.
- [x] State publishes the voltage, collector angle, azimuth, sweep stops and current, and a share link restores the Setup.
- [x] **Flake** and **Collector reading** are added to the glossary.
- [x] A thin e2e test loads the Mode, and the Tool joins the display-fit list.

## Comments

**Built (2026-12-15, branch `ed-05-nickel-lobe`).** `tools/electron-diffraction/`: `electron-diffraction.js` (Tool, `side` layout), `index.html` (Standalone, passes the Setup option `wavesOpen: true`), `modes/davisson-germer.js`, `engine.js` (the physics engine's one entry; re-exports `wavelength.js` and `nickel.js`, and is where graphite, the TEM image and resolution will be added), `apparatus.js` (pure SVG markup), `meter.js`, `waves.js`, `layers.js` (`LAYERS`: the `layerWaves` window as a Revealable layer; `STANDALONE_ONLY`: `azimuth`, `azimuthSweep`, for ticket 10's hide lists). Engine tests in `tests/unit/electron-diffraction/engine.test.js`; e2e in `tests/e2e/electron-diffraction-standalone.spec.js`. The Record box, the Log and the Display tabs are left to ticket 06: the apparatus pane sits directly in the `.fw-display` so 06 can wrap it in `displayTabs`.

**Second set of rows (D/√3): included.** The engine adds the six lobes of the rows 0.124 nm apart, 30° in azimuth from the first set, opening above about 97.6 V. With fcc stacking their layer-to-layer stacking phase is a whole cycle (G·s = 2π(h+k)/3 is a multiple of 2π for the (11)-type rows), so they are six-fold and set only by the layer spacing and inner potential. They are weak here (about 0.4–0.5 above the background at 108–110 V, near φ ≈ 70°) and, as the spec says, never reach the collector at the preset azimuth (tested). The layer waves window shows only the first-set lobe nearest the collector.

**LEED reference check.**
- *Inner potential.* J. E. Demuth, P. M. Marcus and D. W. Jepsen, "Analysis of low-energy-electron-diffraction intensity spectra for (001), (110), and (111) nickel", *Phys. Rev. B* **11**, 1460 (1975) (abstract, https://journals.aps.org/prb/abstract/10.1103/PhysRevB.11.1460): fitting LEED I–V spectra from 10 to 220 eV, a constant 11 eV inner potential leaves small systematic peak shifts, which they read as an inner potential falling from the expected static value of 13.5 eV at low energy to about 9 eV near 220 eV. **Verdict: agrees.** The model's 13 V is within 0.5 V of the low-energy value, which is the range Davisson–Germer works in (20–110 V). An energy-dependent inner potential would move the 105 V maximum a few volts higher; not worth modelling.
- *Azimuth behaviour.* R. K. Gehrenbeck, "Electron diffraction: fifty years ago", *Physics Today* **31**(1), 34 (1978): Davisson and Germer's first beam (6–8 January 1927) was at 65 V and a colatitude of 45°, where a peak had been expected near 78 V; an azimuth curve at 65 V and 45° "immediately" showed the threefold azimuthal symmetry of the crystal. **Verdict: agrees in kind.** The model is three-fold (pattern repeats every 120°, not 60°; tested), and its other three directions come into step near 69 V with the lobe near 44°; the historical 65 V beam at 45° is consistent with that within the model's accuracy. Not confirmed from the original papers: that the 65 V beam lay in the azimuth 60° from the 54 V beam's (as I recall from Davisson and Germer, *Phys. Rev.* **30**, 705 (1927), which I could not open), and the original's figures. The spec is left unchanged; if the instructor wants the other directions nearer 65 V, the layer amplitude ratio and inner potential are the only knobs, and moving one breaks the 54 V preset.
- Both sources were read only through their abstract (Demuth et al.) or the article's PDF text (Gehrenbeck); the full Demuth paper is paywalled.

**Smaller decisions.**
- State also publishes `current` as the noise-free collector current (the needle shows noise on top), so a Condition never sees noise.
- Defaults from the approved mockup: 54 V, φ = 75°, stops 20° and 90°, azimuth 0 (the preset).
- The layer-waves window is a Control (`layerWaves`, a Revealable layer) so a Task can hide it outright; open/minimized stays unsaved and is set at mount by the `wavesOpen` Setup option.
- The noise model is the mockup's: σ = 0.02·√(i + 0.05), about 1 % of the 54 V peak there (tested at 1.0 ± 0.2 %).
