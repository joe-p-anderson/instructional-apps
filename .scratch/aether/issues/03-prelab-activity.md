# 03: Activity "Interferometry pre-lab"

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A PHY 2300 student opens the pre-lab before lab, passes the Name gate, and works through one Part in the Interference Mode:

- count fringes for a known mirror displacement and find λ from N = 2Δd/λ;
- read a fractional fringe shift with the eyepiece and micrometer drum;
- convert a time difference into a fringe shift with ΔN = cΔt/λ.

The student is graded as they go and downloads a Report to turn in on Brightspace.

**Blocked by:** 02

**Status:** resolved

- [x] The Activity is pure data (JSON) that names the `aether` Tool, with course "PHY 2300", and it has an Activity page. It is listed under PHY 2300 in the root index and the README.
- [x] One Part in Interference Mode, with its Setup fixed. White light is not shown.
- [x] Three numeric Questions keyed by State expressions, with tolerances that suit each reading. Hints never state the passing value, and keys are encoded.
- [x] It opens in the Activity editor like the other Activities.
- [x] Runner-core unit test with `stubTool`:
  - the Activity names the Tool, its Part uses the `interference` Mode and the intended Setup, and the course is PHY 2300;
  - correct answers pass and wrong ones fail;
  - the numeric keys agree with the engine at the Part's Setup.
- [x] Playwright (the pre-lab page's only e2e file): the Name gate blocks the Part, Submitting one numeric Task succeeds, and the Report downloads.

## Comments

Built on `aether-03`: `tools/aether/activities/interferometry-prelab.{json,html}` (page from the `activityPage` template), `tests/unit/aether/prelab-activity.test.js`, `tests/e2e/aether-prelab-activity.spec.js`, PHY 2300 Activities list in the root index, README line, and the file added to the editor round-trip list (`tests/unit/editor/core.test.js`). No change to the Tool.

Setup `{ dd: 0, lambda: 543.5, shift: 0.37, dt: 2.5, reading: 0 }`; Tasks fringe count → λ (key `lambda`, relTol 0.03), drum reading (key `offset`, tol 0.03, modulus 1), Δt → ΔN (key `299792458 * dt * 1e-15 / (lambda * 1e-9)`, relTol 0.04). One Question point each, 0 per Task.

Open decisions from tickets 01–02, settled:

- **Hiding λ:** `lambda` and `shift` are hidden from the first Task (a locked slider would show the value). The beam colour in the schematic still hints at "green"; the laser is 543.5 nm, so the bench's red 632.8 nm fails.
- **Mirror-slider precision:** the Mode is unchanged. The student holds an arrow key on the slider (0.001 µm a step, about 0.004 fringe) or drags slowly to count, and fine-tunes by arrow keys or the number box. The Task asks for at least 10 fringes, against the crosshair, and the ±3% tolerance allows a stop a few tenths of a fringe off while failing a count off by one in ten. A finer "mirror screw" Control was not needed for this.
- **`shift` and `dt` combined:** option (a). One Setup holds both for the whole Part (Tasks cannot set values), and the eyepiece shows their sum. The reading Task is keyed on the State `offset` (2Δd/λ + shift + cΔt/λ) with modulus 1: the key follows whatever the student did, including where the counting Task left the mirror, so the reading Task locks `dd`. The Δt Task is pure calculation from the locked Δt and the student's own λ; `shift` is non-zero so the drum fraction (0.75 at Setup) is not ΔN's fraction (0.38). The Mode's offset sum was kept as it is (option (c) rejected: the spec has Δt shift the fringes).
- **±1 fringe of a drum reading:** the Question's `modulus: 1` accepts either neighbouring bright fringe (0.75 or −0.25 at Setup). The prompt asks for the fringe to the right of the fiducial anyway.
- **Counting mark:** the counting Task uses the crosshair (put on a bright fringe with the drum first), not the fiducial, since the presented shift keeps a bright fringe off the fiducial at the start.

Done on branch `aether` (merge 296215e); code-review fixes in merge `aether-review`.

- 2026-12-02 (code review): two notes above are out of date. The drum-reading Task's tolerance is now ±0.05 fringe, not 0.03, since the drum reads mm and the student divides by a measured spacing (ticket 11). The mirror is no longer a slider with 0.001 µm arrow-key steps: it is dragged in the schematic at 0.016 µm per px, with arrow-key steps of 0.016 µm (ticket 14).
