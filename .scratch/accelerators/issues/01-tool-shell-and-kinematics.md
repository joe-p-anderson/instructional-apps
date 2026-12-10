# 01: Tool shell, shared Controls and the kinematics engine

**What to build:** The `accelerators` Tool ("Particle Accelerators") on framework v1:

- **Modes:** `linac`, `cyclotron`, `synchrotron` and `quadrupole`, one tab per Mode in Standalone mode, in the `side` layout. Each Mode is a placeholder here.
- **Shared Controls, with the same ids in every Mode:**
  - the particle picker (e⁻, p, d, α);
  - the Relativity toggle (off by default);
  - the time Controls (Play / Pause / Reset, speed, Run to end), shown in Linac, Cyclotron and Synchrotron.
- **The v > c badge:** v/c readouts turn red with "v > c: Newtonian model invalid".
- **Engine:** the pure engine starts here, with the particles (CODATA charge and mass) and the kinematics K ↔ v ↔ p ↔ γ under each setting, including the v > c flag.
- **Page:** a Standalone page, listed under PHY 2300 in the root index and the README after Muon Time Dilation.

See [spec](../spec.md): Shared across Modes, The accelerator engine (Kinematics), Tool and Modes, State, Site.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The Tool follows the framework v1 Tool contract with the four Modes. Each Mode can be mounted several times on one page (ADR 0002).
- [ ] node:test unit tests cover:
  - K ↔ v ↔ p round trips in both kinematics;
  - Newtonian v > c flagged exactly when K > ½mc²;
  - relativistic v < c for every K;
  - the particle constants.
- [ ] The State publishes the Mode, the particle and the relativity setting.
- [ ] The Displays never scroll, and drawn text is at least 13 px. The Controls are keyboard-operable.
- [ ] A Playwright Standalone spec covers the four Mode tabs and the shared Controls in each. The Tool is added to the display-fit spec's list.
