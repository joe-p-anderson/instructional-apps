# 04: Fizeau Mode: apparatus and Model lines

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A Fizeau Mode tab. The student sets the water speed v and sees the apparatus schematic animate the flow. Pressing Reverse flips the flow, the beams' legend and the arrows, and the eyepiece fringes slide to their new position over about a second. A plot of reversal shift ΔN_rev against v shows one straight line through the origin for each Model, and only the slopes tell them apart. Each Model is labelled, and the two strawmen are marked as such. The Total drag and Lorentz/Einstein Models carry their notes.

The schematic, eyepiece, drum and plot were settled in the prototype (branch `prototype/aether-fizeau-reading`, commit 0526143, variant D). Their arrangement on the page still needs design work. The prototype must not ship.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The engine has a Model table. For each of the four Models it gives:
  - the drag coefficient as a function of n: 0, 1, 1 − 1/n², and 1 − 1/n²;
  - the normalized M–M factor: 1, 0, 1, 0;
  - its label and note text.
- [ ] The Stokes note on Total drag is checked against a primary or history-of-physics source before its text is final. Record the source in a comment on this ticket.
- [ ] The engine gives the Fizeau reversal shift for a Model, from the exact travel-time difference over two tubes of length L with the flow reversed. The historical defaults are L ≈ 1.49 m, n = 1.333, λ ≈ 526 nm and v up to about 7 m/s.
- [ ] The engine converts a dimensionless f into the fringe-unit line the plot draws.
- [ ] The schematic follows the spec's layout:
  - left to right: end mirror, lens, the C-shaped water tube, slit plate, lens, beam splitter;
  - the source is below the splitter and the eye is to its right;
  - two coloured beams go round in opposite senses, with direction arrows;
  - moving dashes show the flow, paced by v, with no animation at v = 0;
  - the v arrows, the dashes and the "with the flow" legend flip on Reverse.
- [ ] The eyepiece and drum are reused. Fringes are noise-free in this ticket; noise arrives in 05.
- [ ] The plot shows one Revealable layer per Model.
- [ ] State publishes the Mode, v, flow direction, n, L and λ.
- [ ] Node tests:
  - each Model's f and M–M factor match the table at several n;
  - at small v the exact ΔN_rev matches 8Ln²fv/(λc), and Fresnel and Lorentz/Einstein agree to first order;
  - the historical setup gives a Fresnel ΔN_rev of about 0.4 fringe at the top speed, and Total drag gives about 2.3× that;
  - normalization round-trips from f to the fringe line and back.
- [ ] No new e2e file. Run the existing suite.
