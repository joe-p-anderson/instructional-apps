# 06: Rectifier Mode, half-wave assume-and-verify

**What to build:** The Rectifier Mode for the half-wave circuit:

- **Display:** a schematic of the source v_in = V_p sin θ, one diode and a load R.
- **Controls:** V_p (up to 10 V, default 3 V), R (100 Ω to 10 kΩ), V_on, a phase slider (free in Standalone; an Activity sets it in its Setup and hides it), and a circuit selector, with half-wave the only option for now.
- **Student decisions:** the student clicks the diode to cycle unset → ON → OFF.
- **Assume-and-verify,** using the constant-drop rules:
  - A contradiction turns the diode red, with no numbers.
  - A consistent assumption draws the current path and shows the diode's I or V_d and v_out.
- **Value labels:** a Revealable layer, so an Activity can keep them hidden until Submit.

See [spec](../spec.md): Rectifier Mode, The diode engine (rectifier assume-and-verify), Tool and Modes, State.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] The engine's assume-and-verify takes the circuit, v_in, R, V_on and the assumed states, and returns `consistent` with the values, `contradiction` with the offending diodes, or `no solution` with the involved diodes. node:test unit tests check:
  - for both assumptions at positive, negative and dead-zone v_in, exactly the true one is consistent;
  - half-wave v_out = v_in − V_on above V_on, and 0 otherwise.
- [ ] The State publishes the circuit, V_p, R, phase, each diode's assumed state, whether the assumption is complete, consistent or contradictory, the true states, and v_out when consistent.
- [ ] The value labels hide and show as a Revealable layer, and the State keeps publishing the values while they are hidden.
- [ ] A Playwright test checks that a wrong assumption flags the diode with no values shown, and that the right assumption draws the path and the values.
