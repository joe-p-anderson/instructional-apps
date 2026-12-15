# 10: The Activity, Part 1: Davisson–Germer

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Electron Diffraction Activity, works through the Davisson–Germer Tasks, checks λ from D sin φ against λ from h/√(2meV) at three voltages, and downloads a Report. The Tasks follow the spec's draft; the instructor edits the wording later in the Activity editor.

**Blocked by:** 06 (Collector readings)

**Status:** ready-for-agent

- [ ] The Activity is a JSON file with a page made from the Activity template, listed on the site index and in the README under PHY 2300.
- [ ] Part 1's Tasks: explore the lobe below and above 32 V, then find the peak from the needle, record it and compute λ at 54 V and near 44 V and 65 V.
- [ ] The λ answers are State expressions on the live voltage and collector angle: `0.215 * sin(rad(phi))` and `1.226 / sqrt(V)`, in nm.
- [ ] Conditions check the voltage, and that the collector is within about 3° of the lobe.
- [ ] A registered Condition type that reads the Log checks for a Collector reading with a matching voltage and angle. It does not judge the typed current.
- [ ] The nickel azimuth, Sweep azimuth and the azimuth column in the readings are hidden in every Task.
- [ ] The layer waves start minimized, since they give away the strongest voltage.
- [ ] Prompts include the 1925 accident and the two Thomsons in a sentence or two each, checked against the sources named in the spec.
- [ ] Runner tests: correct answers pass at all three voltages using the engine's lobe angles. A collector off the lobe, or no Collector reading, fails with useful feedback.
- [ ] The e2e test loads the page and submits the first Task.
