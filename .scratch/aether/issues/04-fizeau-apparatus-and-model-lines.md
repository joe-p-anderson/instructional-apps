# 04: Fizeau Mode: apparatus and Model lines

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A Fizeau Mode tab. The student sets the water speed v and sees the apparatus schematic animate the flow. Pressing Reverse flips the flow, the beams' legend and the arrows, and the eyepiece fringes slide to their new position over about a second. A plot of reversal shift ΔN_rev against v shows one straight line through the origin for each Model, and only the slopes tell them apart. Each Model is labelled, and the two strawmen are marked as such. The Total drag and Lorentz/Einstein Models carry their notes.

The schematic, eyepiece, drum and plot were settled in the prototype (branch `prototype/aether-fizeau-reading`, commit 0526143, variant D). Their arrangement on the page still needs design work. The prototype must not ship.

**Blocked by:** 02

**Status:** resolved

- [x] The engine has a Model table. For each of the four Models it gives:
  - the drag coefficient as a function of n: 0, 1, 1 − 1/n², and 1 − 1/n²;
  - the normalized M–M factor: 1, 0, 1, 0;
  - its label and note text.
- [x] The Stokes note on Total drag is checked against a primary or history-of-physics source before its text is final. Record the source in a comment on this ticket.
- [x] The engine gives the Fizeau reversal shift for a Model, from the exact travel-time difference over two tubes of length L with the flow reversed. The historical defaults are L ≈ 1.49 m, n = 1.333, λ ≈ 526 nm and v up to about 7 m/s.
- [x] The engine converts a dimensionless f into the fringe-unit line the plot draws.
- [x] The schematic follows the spec's layout:
  - left to right: end mirror, lens, the C-shaped water tube, slit plate, lens, beam splitter;
  - the source is below the splitter and the eye is to its right;
  - two coloured beams go round in opposite senses, with direction arrows;
  - moving dashes show the flow, paced by v, with no animation at v = 0;
  - the v arrows, the dashes and the "with the flow" legend flip on Reverse.
- [x] The eyepiece and drum are reused. Fringes are noise-free in this ticket; noise arrives in 05.
- [x] The plot shows one Revealable layer per Model.
- [x] State publishes the Mode, v, flow direction, n, L and λ.
- [x] Node tests:
  - each Model's f and M–M factor match the table at several n;
  - at small v the exact ΔN_rev matches 8Ln²fv/(λc), and Fresnel and Lorentz/Einstein agree to first order;
  - the historical setup gives a Fresnel ΔN_rev of about 0.4 fringe at the top speed, and Total drag gives about 2.3× that;
  - normalization round-trips from f to the fringe line and back.
- [x] No new e2e file. Run the existing suite.

## Comments

**Stokes note source (implementer, aether-04).** The Total drag note now reads: "Not historical Stokes. Stokes's dragged aether (1845) was given Fresnel's coefficient inside moving bodies, so it survives both experiments here. It fell to stellar aberration (Lorentz, 1886) and later to rotating-frame experiments." (tools/aether/engine.js, MODELS.)

Checked against:
- G. G. Stokes, "On the Aberration of Light", Phil. Mag. 27 (1845) 9–15 (primary; https://en.wikisource.org/wiki/On_the_Aberration_of_Light): the aether is dragged, at rest relative to the Earth's surface, with irrotational motion (udx + vdy + wdz an exact differential). Confirms "dragged aether (1845)".
- E. T. Whittaker, *A History of the Theories of Aether and Electricity* (1910), Chapter XII, opening section (https://en.wikisource.org/wiki/A_History_of_the_Theories_of_Aether_and_Electricity/Chapter_12): Lorentz's objection that irrotational flow and no slip at the surface cannot both hold, so "no motion will in general exist which satisfies Stokes's conditions"; Planck's compressible-aether remedy (the later Stokes–Planck variant) is also described there as unsatisfactory. Confirms "fell to stellar aberration (Lorentz)". The 1886 date is Lorentz's paper "De l'influence du mouvement de la terre sur les phénomènes lumineux" (Arch. Néerl. 21, 1886).
- Not yet verified verbatim: that Stokes reproduced Fresnel's coefficient inside moving bodies (by aether condensed in matter). Whittaker Chapter IV attributes this to Stokes with a Phil. Mag. 1846 citation, but only a summary of that passage was read. The rotating-frame refutation (Sagnac 1913, Michelson–Gale 1925) postdates Whittaker 1910 and was not checked against a primary source. Someone should read Stokes, "On Fresnel's Theory of the Aberration of Light", Phil. Mag. 28 (1846) 76–81, or Whittaker Chapter IV before treating the note as final.

Done on branch `aether` (merge 5637efb); code-review fixes in merge `aether-review`.
