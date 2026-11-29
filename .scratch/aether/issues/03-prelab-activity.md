# 03: Activity "Interferometry pre-lab"

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A PHY 2300 student opens the pre-lab before lab, passes the Name gate, and works through one Part in the Interference Mode:

- count fringes for a known mirror displacement and find λ from N = 2Δd/λ;
- read a fractional fringe shift with the eyepiece and micrometer drum;
- convert a time difference into a fringe shift with ΔN = cΔt/λ.

The student is graded as they go and downloads a Report to turn in on Brightspace.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The Activity is pure data (JSON) that names the `aether` Tool, with course "PHY 2300", and it has an Activity page. It is listed under PHY 2300 in the root index and the README.
- [ ] One Part in Interference Mode, with its Setup fixed. White light is not shown.
- [ ] Three numeric Questions keyed by State expressions, with tolerances that suit each reading. Hints never state the passing value, and keys are encoded.
- [ ] It opens in the Activity editor like the other Activities.
- [ ] Runner-core unit test with `stubTool`:
  - the Activity names the Tool, its Part uses the `interference` Mode and the intended Setup, and the course is PHY 2300;
  - correct answers pass and wrong ones fail;
  - the numeric keys agree with the engine at the Part's Setup.
- [ ] Playwright (the pre-lab page's only e2e file): the Name gate blocks the Part, Submitting one numeric Task succeeds, and the Report downloads.
