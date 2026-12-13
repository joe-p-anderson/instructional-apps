# 03: First Measurement (tracer bullet)

Spec: .scratch/rutherford/spec.md

**What to build:** The Rutherford Scattering Tool exists, with its Counting and Trajectories tabs in that order. Trajectories is a placeholder until ticket 07. On Counting, the student has α²⁺ from the RBS tandem on one Au foil. They set K, the arm angle and a preset charge, then press **Take measurement**. An animation plays the charge climbing and the counter ticking. When it ends, a row appears in the Measurement log, and the student can copy or download the log as CSV. Layout follows ticket 01's verdict.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] **Nature engine:** a pure module with no DOM, holding:
  - particle and element data for α and Au;
  - the analytic point-Coulomb Rutherford cross-section, in the fixed-target approximation for now;
  - expected counts = (charge ÷ q·e) × atoms/cm² × cross-section × solid angle, with one internal solid angle;
  - a Measurement generator with an injected random source and Poisson counts, which also returns hit times for the animation;
  - CSV text with the header block and the spec's columns. Columns not modelled yet (collimator, current, beam time, rate high) get fixed placeholder values.
- [ ] **Tool shell:**
  - framework v1 contract, Tool id `rutherford`, title "Rutherford Scattering";
  - Modes `counting` and `trajectories`;
  - `side` layout.
- [ ] **Counting Controls:** machine fixed to RBS tandem, beam fixed to α²⁺, K over the tandem's α range, one Au thickness, arm angle 10–170° in 0.5° steps (with the small-angle note at the stop), preset charge, and **Take measurement**.
- [ ] **Chamber drawing and instruments,** as ticket 01 decided, with the arm following the angle.
- [ ] **Animation:** plays the hit list with the integrator and counter, flashes capped at 25 per second of playback. Only one Measurement runs at a time: the Controls lock, and Take becomes **Stop (discard)**, which logs nothing. Instrument readouts keep a fixed width throughout (spec, Instruments).
- [ ] **Measurement log:** on its own Display tab behind Chamber, with the badge, grouping and order the spec gives. Row delete, Download CSV, Copy CSV.
- [ ] **Log plot:** counts ÷ beam charge against θ, ±√N bars, log/linear toggle, one colour per setup, hollow points for rate-high.
- [ ] **State:** Counting Setup keys (`machine`, `beam`, `K`, `foil`, `thickness`, `angle`, `charge`), plus the published Measurements list. Measurements live in memory only, and a share link carries only Setup keys.
- [ ] **Listings:** the tool list, the site index and the README under PHY 2300. Add **Measurement** to GLOSSARY.md.
- [ ] **Node tests:**
  - the cross-section matches the Rutherford formula and scales as 1/sin⁴(θ/2) and 1/K²;
  - expected counts scale with charge and thickness;
  - the generator is reproducible for a fixed source, and its mean matches the expected count;
  - the CSV has the header block, the columns and one row per Measurement.
- [ ] **Playwright Standalone spec** (new file):
  - both tabs load in order and the title is right;
  - a Measurement adds a log row;
  - Stop (discard) adds no row;
  - deleting the row removes it;
  - Copy CSV gives the header and the row;
  - a share link carries only Setup keys, and a reload leaves no Measurements.

  Also add the Tool to the display-fit spec's list.
