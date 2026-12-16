# 07: The Activity, Part 1: Step and barrier

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Tunnelling Activity, works through the Step and barrier Tasks in about 8 minutes, and downloads a Report. The Tasks follow the spec's draft; the instructor edits the wording later in the Activity editor.

**Blocked by:** 04 (A step becomes a barrier)

**Status:** ready-for-agent

- [ ] The Activity is a JSON file with a page made from the Activity template, listed on the site index and in the README under PHY 2300.
- [ ] Part 1 has the spec's four Tasks: through V₀ on a step, why R = 1, the wavelength after a barrier, and T at two widths.
- [ ] The T and R layer, which includes the flux boxes, is hidden in the two prediction Tasks and shown again in the Tasks after them.
- [ ] A Condition checks that E ends below V₀ in the first Task.
- [ ] The wavelength Question offers "longer, because the electron lost energy" as a wrong choice.
- [ ] The last Task is set at E = 3 eV and V₀ = 5 eV. Its keys accept both the measured factor from 0.3 to 0.4 nm (4.18) and e^(−2κ × 0.1 nm), which gives 4.26.
- [ ] V₀ is adjustable in the Activity. The last Task starts at E = 3 eV and V₀ = 5 eV, and a Condition checks that both are still set there, because its keys hold only for those values.
- [ ] No Task needs the microwave bench to have been done first.
- [ ] Runner tests: correct answers pass, and each wrong choice fails with useful feedback.
- [ ] The e2e test loads the page and submits the first Task.
