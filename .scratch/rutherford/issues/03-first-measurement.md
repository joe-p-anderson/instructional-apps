# 03: First Measurement (tracer bullet)

Spec: .scratch/rutherford/spec.md

**What to build:** The Rutherford Scattering Tool exists, with its Counting and Trajectories tabs in that order. Trajectories is a placeholder until ticket 07. On Counting, the student has α²⁺ from the RBS tandem on one Au foil. They set K, the arm angle and a preset charge, then press **Take measurement**. An animation plays the charge climbing and the counter ticking. When it ends, a row appears in the Measurement log, and the student can copy or download the log as CSV. Layout follows ticket 01's verdict.

**Blocked by:** 01

**Status:** resolved

- [x] **Nature engine:** a pure module with no DOM, holding:
  - particle and element data for α and Au;
  - the analytic point-Coulomb Rutherford cross-section, in the fixed-target approximation for now;
  - expected counts = (charge ÷ q·e) × atoms/cm² × cross-section × solid angle, with one internal solid angle;
  - a Measurement generator with an injected random source and Poisson counts, which also returns hit times for the animation;
  - CSV text with the header block and the spec's columns. Columns not modelled yet (collimator, current, beam time, rate high) get fixed placeholder values.
- [x] **Tool shell:**
  - framework v1 contract, Tool id `rutherford`, title "Rutherford Scattering";
  - Modes `counting` and `trajectories`;
  - `side` layout.
- [x] **Counting Controls:** machine fixed to RBS tandem, beam fixed to α²⁺, K over the tandem's α range, one Au thickness, arm angle 10–170° in 0.5° steps (with the small-angle note at the stop), preset charge, and **Take measurement**.
- [x] **Chamber drawing and instruments,** as ticket 01 decided, with the arm following the angle.
- [x] **Animation:** plays the hit list with the integrator and counter, flashes capped at 25 per second of playback. Only one Measurement runs at a time: the Controls lock, and Take becomes **Stop (discard)**, which logs nothing. Instrument readouts keep a fixed width throughout (spec, Instruments).
- [x] **Measurement log:** on its own Display tab behind Chamber, with the badge, grouping and order the spec gives. Row delete, Download CSV, Copy CSV.
- [x] **Log plot:** counts ÷ beam charge against θ, ±√N bars, log/linear toggle, one colour per setup, hollow points for rate-high.
- [x] **State:** Counting Setup keys (`machine`, `beam`, `K`, `foil`, `thickness`, `angle`, `charge`), plus the published Measurements list. Measurements live in memory only, and a share link carries only Setup keys.
- [x] **Listings:** the tool list, the site index and the README under PHY 2300. Add **Measurement** to GLOSSARY.md.
- [x] **Node tests:**
  - the cross-section matches the Rutherford formula and scales as 1/sin⁴(θ/2) and 1/K²;
  - expected counts scale with charge and thickness;
  - the generator is reproducible for a fixed source, and its mean matches the expected count;
  - the CSV has the header block, the columns and one row per Measurement.
- [x] **Playwright Standalone spec** (new file):
  - both tabs load in order and the title is right;
  - a Measurement adds a log row;
  - Stop (discard) adds no row;
  - deleting the row removes it;
  - Copy CSV gives the header and the row;
  - a share link carries only Setup keys, and a reload leaves no Measurements.

  Also add the Tool to the display-fit spec's list.

## Comments

Implemented on branch `rutherford-03-first-measurement`. Notes for later tickets:

- **Module layout** (`tools/rutherford/`): `particles.js` (shared data table, α and Au only), `apparatus.js` (what the Counting student can set: machines, K ranges, ladder slots, charges, collimators, `FIXED` placeholders and the `read*` validators), `nature.js` (the nature engine: `rutherford()`, `crossSection(setup)`, `atomsPerCm2`, `expectedCounts(setup)`, `poisson`, `playbackLength`, `generateMeasurement(setup, random)`), `csv.js`, `format.js` (fixed-width readouts), then DOM pieces `chamber.js`, `rack.js`, `playback.js`, `log.js`, `plot.js`, `tabs.js`, `draw.js`. CSV is its own pure module (`csv.js`), as in Muons, rather than inside `nature.js`.
- **Seam for ticket 06:** `crossSection({ beam, foil, K, angle })` is the one function `expectedCounts` calls; swap its body for the partial-wave sum (lab, with kinematics from 04). Ticket 05's collimator averaging belongs in `expectedCounts` (it currently multiplies by one internal solid angle, the Wide aperture's π(2.5°)²).
- **Units in Setup and log entries:** K in MeV, thickness in µm, angle in degrees, charge in µC, current in nA, beam time in s. Ids: machine `tandem`, beam `alpha`, foil `Au`, collimator `wide`.
- **Placeholders (ticket 05):** every Measurement uses `apparatus.js` `FIXED = { collimator: 'wide', current: 1 }`, so beam time = charge ÷ 1 nA is real; `rateHigh` is always false (no dead time yet). The log and CSV write these values.
- **Au thickness 0.05 µm is provisional:** chosen to keep the mean energy shift near 2 % of K at 1 MeV; ticket 04 must pin it from ASTAR and record it.
- **Poisson sampler:** Knuth below a mean of 10, Hörmann's PTRS above (exact, O(1)); unit-tested at ~8, ~80 and ~10⁵ counts.
- **Hit times:** the generator returns uniform hit times, one per count, or `round(25 × playbackLength(T))` of them when thinned; the counter then runs pro rata.
- **Grouping/colour key** (`log.js` `setupOf`): machine, beam, K, foil slot (element *and* thickness) and collimator. Thickness is included so the thickness test shows two series rather than one scattered one.
- **Controls:** the foil select's Control id is `slot` (value `'Au 0.05'`); State publishes `foil` and `thickness`. While a Measurement plays, the Setup Controls are locked only if not already locked, and only those are unlocked after.
- **Chamber drawing** is SVG laid out on the mockup's 640 × 472 grid, scaled to the box, with every label at ≥ 13 CSS px (labels grow relative to the drawing in a small Display). With 13 ladder slots (ticket 04) the side-view inset will need a compact layout.
- **Stop note** sits in the Controls column under the arm angle slider, shown only at 10°.
- **Trajectories placeholder** declares Setup keys `beam`, `target`, `K` (needed by the Setup-keys contract spec) and shows a "to come" note; ticket 07 replaces it and adds `model`, `frame`, `b`, `zoom`.
- **display-fit spec:** its Tool loop now counts only the frame's Mode tabs (`.fw-tabs`), because the Counting Display's own Chamber / Measurement log tabs also have role `tab`. The Rutherford spec checks the log tab's fit and text floor itself.
- Published `expectedCounts` in State already (spec), never shown.
- **Other specs touched:** `activity-editor.spec.js`'s journey test hard-codes the Tool list; Rutherford Scattering is added there. Pre-existing on `rutherford` (also failing without this branch): `display-fit` for diodes and the diodes load-line Activity (Display text under 12 px).
