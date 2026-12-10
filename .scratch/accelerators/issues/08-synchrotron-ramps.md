# 08: Synchrotron Mode with B and f_RF ramps

**What to build:** the Synchrotron Mode with no radiation yet, as the spec and the mockup verdict (ticket 07) describe:

- **Controls:** ρ, K_inj, cavity V (ΔK per turn), and the **Ramp B** and **Ramp f_RF** toggles. Harmonic number 1.
- **Ramps:** each one tracks the value the beam needs: B = p/qρ and f = v/2πρ.
- **Outcomes:**
  - B frozen: the orbit radius grows until it hits the outer wall.
  - f frozen: the beam loses phase.
- **Displays:** the ring view (exaggerated pipe and orbit offset) and the B(t), f(t) and K(t) ramp plots, each with the value the beam needs.
- **Run to end:** a coarse step for very long runs (10⁶ turns or more).

See [spec](../spec.md): Synchrotron Mode, The accelerator engine (Synchrotron), State.

**Decisions needed from the instructor:**

Waits on the ticket 07 verdict:
- **Variant:** which Synchrotron layout, ring exaggeration, ramp-plot style and animation sampling to build.
- **Pipe half-width:** fixed (±30 mm in the mockup) or a Control. "Hit wall" is measured against it.

**Blocked by:** 01, 07

**Status:** ready-for-human

- [ ] Engine unit tests:
  - with both ramps on, r = ρ, B = p/qρ and f = v/2πρ every turn, in both kinematics;
  - B frozen gives "hit wall";
  - f frozen gives "lost phase";
  - the coarse step agrees with turn by turn where they overlap.
- [ ] The State publishes B, f_RF, the required B and f, turns, the outcome and the gain per turn.
- [ ] Playwright: turning a ramp off changes the outcome.
