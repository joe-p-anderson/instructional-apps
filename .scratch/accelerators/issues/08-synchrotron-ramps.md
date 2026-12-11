# 08: Synchrotron Mode with B and f_RF ramps

**What to build:** the Synchrotron Mode with no radiation yet, as the spec and the mockup verdict (ticket 07) describe:

- **Controls:** ρ, K_inj, cavity V (ΔK per turn), and the **Ramp B** and **Ramp f_RF** toggles. Harmonic number 1.
- **Ring:** 8 bending arcs of radius ρ joined by straights of 0.7ρ, so C = 2πρ + 5.6ρ.
- **Ramps:** each one tracks the value the beam needs: B = p/qρ and f = v/C.
- **Outcomes:**
  - B frozen: the orbit radius grows until the beam position x reaches the outer wall at +30 mm (fixed, no Control).
  - f frozen: the beam loses phase.
- **Displays,** in variant B's layout:
  - the ring view, with an automatic labelled radial exaggeration of the pipe band and the offset, magnets filled by B/B_max and the cavity by V, with a key;
  - the true-scale pipe strip under it, showing the beam position x and its recent trail;
  - the **Ramps** tab: B(t) and f(t) with a pale "needed" band and a "% vs needed" callout, and K(t) with a dotted "no losses" line. The bands, callouts and the "no losses" line are revealable layers (Control ids, no visible switch).
- **Playback:** the run plays in a set time ("Plays in", 3–120 s, default 20 s), and the dot's speed is proportional to v.
- **Run to end:** a coarse step for very long runs (10⁶ turns or more).

See [spec](../spec.md): Synchrotron Mode, The accelerator engine (Synchrotron), State.

**Blocked by:** 01, 07

**Status:** ready-for-agent

- [ ] Engine unit tests:
  - with both ramps on, r = ρ, B = p/qρ and f = v/C every turn, in both kinematics;
  - B frozen gives "hit wall";
  - f frozen gives "lost phase";
  - the coarse step agrees with turn by turn where they overlap.
- [ ] The State publishes B, f_RF, the required B and f, turns, the outcome and the gain per turn.
- [ ] Playwright: turning a ramp off changes the outcome.

## Answer

Settled by the ticket 07 verdict (2026-12-11), and written into the spec:

- **Variant:** B, the ring and pipe strip on the left and tabbed Ramps | Loss vs gain on the right, with A's automatic labelled exaggeration on the ring.
- **Pipe half-width:** fixed at ±30 mm, no Control.
- **Ramp plots:** needed bands with "% vs needed" on B and f; a dotted "no losses" line on K. These are revealable layers.
- **Sampling:** time-compressed playback ("Plays in"), the dot's speed proportional to v; no scrubber.
