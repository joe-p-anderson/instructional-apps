# 03: First summit Exposure

Spec: .scratch/muon-decay/spec.md

**What to build:** On the Oscilloscope tab, at Mt. Washington, the student picks an Exposure length and presses **Take exposure**. A sped-up animation plays the masked scope face, with a simulated clock and a counter, as decay pulses come out from behind the mask edge one by one. When it ends, a Fig. 5-style photo of the Exposure appears in the Exposure list, stamped with its Site, iron, length and counter total.

**Blocked by:** 02

**Status:** done

- [ ] The engine gives the summit rate of stopped muons for an Energy band. It integrates a smooth mountain-altitude spectrum dN/dE, normalized so 10 layers at Mt. Washington give 563/h.
- [ ] The engine models decays at rest:
  - μ⁺ decays with τ = 2.197 µs;
  - μ⁻ (fixed μ⁺/μ⁻ ratio of about 1.25) has an effective lifetime of about 2.03 µs, and about 8% are captured with no electron.
- [ ] The engine's Exposure generator takes a Site, iron, length and an injected random source. It returns an ordered event list, each event with a wall-clock time, a decay time in µs and a kind (true decay or false pulse):
  - counts are Poisson;
  - events before 0.5 µs or after 8.5 µs are dropped;
  - false pulses arrive at (through-going rate)² × 8.0 µs, with 21/s through-going at the summit, uniform over the visible window;
  - the counter total is the number of visible events.

  The Tool draws fresh randomness for each Exposure.
- [ ] Oscilloscope Mode Controls: its own compact Site selector and iron stepper, an Exposure length of 1, 2, 5 or 10 min, and **Take exposure**. A banner reminds the student to work out the iron in Detector setup. Until ticket 05 lands, Cambridge can use the summit rate with a "sea level not modelled yet" note.
- [ ] The animation plays the event list in wall-clock order at a fixed speed-up (10 min in about 20–30 s), with a clock and counter. It can be stopped, and a stopped Exposure is discarded. Only one Exposure runs at a time.
- [ ] The photo is drawn from the stored event list:
  - pulse lines hang from the mask edge at x = decay time;
  - a bright slit spot and a faint glow, as in Fig. 5;
  - a dotted line on the mask marks the hidden t = 0.
- [ ] Scope State: Setup keys `site`, `layers` and `exposureMinutes`, plus the Exposures list (id, Site, layers, length, counter total, event list). Changing the Site or iron keeps earlier Exposures.
- [ ] Node tests, with an injected random source:
  - 10 layers at the summit give 563/h;
  - the generator is reproducible for a fixed source;
  - no event falls before 0.5 µs or after 8.5 µs;
  - the mean count over many Exposures matches rate × length;
  - true-decay times fit an exponential with a lifetime of about 2.1 µs, and setting the capture fraction to zero gives 2.197 µs;
  - false pulses are about 2½% of summit counts and spread evenly over the window.
- [ ] Playwright (in the Standalone file): a 1-min Exposure finishes and adds a photo to the list with a counter total.

## Comments

- 2026-11-30: resolved on integration branch `muons`, merged at 13598f3; code-review fixes merged at 439a856 (side layout, no Exposure persistence, per instructor).
