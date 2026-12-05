# 10: Activity 2, "Rectifiers"

**What to build:** The second Activity on the `diodes` Tool, about 50 minutes, course "PHY/EGR 3120", in the Rectifier Mode. Setup: V_p = 3 V and V_on = 0.7 V in Parts A and B.

- **Instant Tasks:** the Activity sets the phase, and the student must reach a consistent assumption (a Condition). They type v_out (numeric, State-expression key) while the value labels are hidden, and the labels show after Submit.
- **Part A, Half-wave:**
  - instants at 90° (ON, 2.3 V), 270° (OFF, 0 V) and 8° (positive but OFF, the dead zone);
  - then the waveform is revealed, and students type the turn-on angle (`asin(V_on/V_p)` in degrees, ±1°) and explain the shaded gap in a text Question.
- **Part B, Bridge:**
  - instants at 90° (one pair, 1.6 V), 270° (the other pair, still +1.6 V) and 20° (above one drop but below two, so all OFF);
  - then the waveform is revealed, and students type the peak (V_p − 2V_on) and the turn-on angle (`asin(2*V_on/V_p)`).
- **Part C, Compare models:** contrasts V_on = 0, 0.7 V and Shockley on the revealed waveforms of both circuits. **Its Questions are not yet settled with the instructor.**

Then list the Activity under PHY/EGR 3120 in the root index and the README.

See [spec](../spec.md): Activity 2, Activities, Site, Further Notes.

**Blocked by:** 08.

**Status:** needs-info (Part C's Questions must be settled with the instructor; Parts A and B are ready).

- [ ] The Activity is pure data in the Tool's activities, with encoded answer keys (ADR 0004 and ADR 0005).
- [ ] Runner-core unit tests with `stubTool` check that:
  - the Activity names the `diodes` Tool, and its Parts use the `rectifier` Mode;
  - each instant Task's Condition requires a consistent assumption, and its value layer is hidden until Submit;
  - the State-expression keys judge correctly;
  - the keys are encoded.
- [ ] A Playwright Activity spec covers the Name gate, an instant Task (flagged wrong assumption, then a consistent one, then Submit), and downloading the Report.
- [ ] The Activity is listed in the index and the README.
