# 13: Resolution panel

Spec: [spec.md](../spec.md)

**What to build:** In Standalone mode, a student compares the electron's wavelength with what a real lens can resolve, and turns on an aberration corrector to see what the 1998 advance changed.

**Blocked by:** 09 (The TEM image and its aperture), 11 (The Activity, Parts 2 and 3)

**Status:** resolved

- [x] The panel sits under the rays in the Ray diagram tab. Its title bar minimizes and opens it, and it starts minimized.
- [x] The panel plots resolution against aperture angle: diffraction, spherical aberration and the total.
- [x] It has its own voltage, 1–300 kV, and shows λ both relativistic and Newtonian.
- [x] A corrector toggle removes the spherical aberration.
- [x] Markers at 0.213 nm and 0.123 nm show whether graphite's spacings are resolved.
- [x] Engine tests: at 200 kV the best resolution is near 0.23 nm uncorrected and 0.12 nm corrected.
- [x] Changing the panel never changes the TEM image, and the page says so.
- [x] The panel is a Revealable layer, and it and its Controls are hidden in every Task of the Activity, with a runner-level test.

## Comments

**Built (2026-12-15, branch `ed-13-resolution-panel`).** Engine: `tools/electron-diffraction/resolution.js` through `engine.js` (`RESOLUTION`, `resolution(alpha, kV, { corrector })`, `bestResolution(kV, { corrector })`), tested in `tests/unit/electron-diffraction/resolution.test.js`: at 200 kV the best is 0.232 nm at 7.7 mrad uncorrected and 0.124 nm at 17.5 mrad corrected; the full C_s α³ would give 0.32 nm. Panel (DOM): `tools/electron-diffraction/resolution-panel.js`, appended under the rays in the TEM Ray diagram tab by `modes/tem.js`.

**Decisions.**
- Chromatic blur is 5 nm × α at 200 kV, scaled as 200/kV at other voltages (the mockup's guess: a fixed energy spread, so ΔE/E falls as V rises). Only the 200 kV numbers are in the spec.
- Three Controls: `resolution` (the panel, a Revealable layer: `LAYERS.tem`), `panelV` (slider, 1–300 kV) and `corrector` (toggle). All three are in `STANDALONE_ONLY.tem`, so every TEM Task's `hide` names them (runner test, plus an Activity e2e check that the panel is hidden in Part 3).
- `panelV` and `corrector` are now live State but **not Setup keys**: not saved, not in share links (the panel is Standalone only and its open/minimized is unsaved too). Easy to add to `setupKeys` later if wanted.
- The readouts give the best resolution to 3 figures ("0.124 nm"), beside "(10) resolved / not resolved" and "(11) …", so the markers' verdict is never hidden by rounding. Note: corrected at 200 kV the model's best (0.124 nm) is just short of (11)'s 0.123 nm, so (11) reads "not resolved" until 202 kV; this is honest to the spec's numbers.
- "Does not change the image." is on the panel's bar; the body adds that the image keeps an ideal lens (spec "On the page"). The panel redraws on its own frame; the image is never repainted by it (e2e compares the canvas pixels).
- Layout: open, it shares the tab with the rays at 1366 × 768. Where the tab is under 600 px tall or 460 px wide (683 × 768, phones), opening it fills the tab until minimized, so nothing scrolls.

**Review fix (2026-12-15, branch `ed-review-fixes`).** `panelV` and `corrector` are now TEM Setup keys, as the spec's "State, TEM" lists them and its "Not saved" list doesn't: a reload and a share link restore them; `restore()` reads `panelV` as a whole kV in 1–300 and `corrector` only as a boolean, ignoring anything else (Standalone e2e). The panel stays Standalone only; whether it is open is still not saved.
