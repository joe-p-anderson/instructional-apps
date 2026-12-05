# 08: v_out strip and the revealed waveform

**What to build:** A v_out(θ) strip under the Rectifier schematic, over one cycle:

- **Student points:** each consistent assumption plots a point at (θ, v_out).
- **Revealed waveform:** a Revealable layer with the true v_out(θ) for the current circuit and the intervals where all diodes are off shaded. It has its own model switch: ideal (V_on) or Shockley (n, I₀, T), the same Controls as ticket 02.
- **Constant-drop decisions:** the student's on/off decisions and their points stay constant-drop, whatever the revealed waveform's model.
- **Standalone:** the reveal is a toggle.

See [spec](../spec.md): Rectifier Mode, The diode engine (rectifier true solution and waveform).

**Blocked by:** 02, 07.

**Status:** ready-for-agent

- [ ] node:test unit tests check:
  - dead-zone half-widths of sin⁻¹(V_on/V_p) for the half-wave and sin⁻¹(2V_on/V_p) for the bridge;
  - peaks of V_p − V_on and V_p − 2V_on;
  - the Shockley waveform is continuous, with no sharp turn-on;
  - the true solution matches the single consistent assumption from tickets 06 and 07.
- [ ] Student points persist across phase changes within a Part and clear when the circuit, V_p or R changes.
- [ ] The State publishes the number of student points.
- [ ] A Playwright test checks that a consistent assumption adds a point, that the reveal toggles, and that its model switch changes the waveform.
