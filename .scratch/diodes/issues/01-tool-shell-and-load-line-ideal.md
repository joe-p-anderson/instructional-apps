# 01: Tool shell and Load line Mode with the ideal model

**What to build:** The `diodes` Tool ("Diode Circuit Behavior") on framework v1:

- **Modes:** `loadline` and `rectifier`, one tab per Mode in Standalone mode. Rectifier is a placeholder here.
- **Load line Mode works end to end with the ideal (constant-drop) model:**
  - **Sliders:** V_in (−3 to +3 V), R (100 Ω to 1 kΩ) and V_on (0 to 1 V, default 0.7 V).
  - **I–V plot:** V_d on the horizontal axis (about −3 to +3 V) and a fixed I axis (about −5 to +30 mA). It draws the ideal diode curve, the load line I = (V_in − V_d)/R and the operating point, with V_d, I_d and V_R read-outs.
- **Engine:** the pure diode engine starts here, with the ideal I–V curve, the load line and the ideal operating point. It is the Tool's only source of physics.
- **Page:** a Standalone page, listed under PHY/EGR 3120 in the root index and the README after the semiconductors entries.

See [spec](../spec.md): Diode models, Load line Mode, The diode engine, Tool and Modes, State.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The Tool follows the framework v1 Tool contract with Modes `loadline` and `rectifier`. Each Mode can be mounted several times on one page (ADR 0002).
- [ ] The engine is a pure module with no DOM. node:test unit tests check:
  - the ideal curve is I = 0 below V_on, with its vertical segment at V_on, and V_on = 0 gives the perfect switch;
  - the load line's intercepts are V_in and V_in/R;
  - V_in ≤ V_on gives I = 0 and V_d = V_in; otherwise I = (V_in − V_on)/R;
  - V_R = V_in − V_d.
- [ ] The I axis is fixed and never autoscales, so changing R pivots the load line around V_in.
- [ ] The State publishes the Mode, model, V_on, V_in, R, V_d, I_d (in A and mA) and V_R.
- [ ] The Displays never scroll, and drawn text is at least 13 px. The Controls are keyboard-operable.
- [ ] The Standalone page loads both Mode tabs and is listed in the index and the README.
- [ ] A Playwright Standalone spec covers the Mode tabs and the sliders moving the operating point. The Tool is added to the display-fit spec's list.
