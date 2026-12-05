# 07: Full-wave bridge circuit

**What to build:** A full-wave bridge (four diodes and a load R) as the second option in the Rectifier circuit selector:

- Each of the four diodes is clickable, like the half-wave's diode.
- Assume-and-verify covers all 16 on/off assumptions.
- A consistent assumption draws the conducting pair's current path through the load.

See [spec](../spec.md): Rectifier Mode, The diode engine.

**Blocked by:** 06.

**Status:** ready-for-agent

- [ ] node:test unit tests check:
  - for all 16 assumptions at positive, negative and dead-zone v_in (including 2V_on > v_in > V_on), exactly the true assumption is consistent, and every other is flagged on at least one diode;
  - for v_in > 2V_on, the correct pair conducts and v_out = v_in − 2V_on;
  - for negative v_in, the opposite pair conducts and v_out keeps its sign.
- [ ] Assumptions with no consistent solution (for example two conducting diodes fighting the source) flag every diode involved.
- [ ] Switching the circuit resets every diode to unset.
- [ ] The schematic fits within display-fit.
- [ ] A Playwright test checks the bridge's right pair at a positive phase and the right pair at a negative phase.
