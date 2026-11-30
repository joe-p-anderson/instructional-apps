# 01: Mockup: Detector setup, Oscilloscope schematic, live view and Exposure photo

Spec: .scratch/muon-decay/spec.md (vocabulary from GLOSSARY.md plus **Site**, **Energy band**, **Exposure**, **Reading**; builds on framework v1, Spec 0001; respects ADR 0002).

**What to build:** A throwaway prototype page that the instructor opens to decide how the Tool should look and behave before either Mode is built, in the style of the Aether Fizeau-reading prototype. It shows variants where a choice is open. The physics can be rough: placeholder range and speed curves and placeholder rates are fine. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] **Detector setup:**
  - the side view of the iron pile (3-in bar layers) over the scintillator and photomultiplier;
  - the iron stepper and the Site selector;
  - the range–energy plot with its iron and iron-plus-plastic lines and the Energy band shaded on the energy axis;
  - the v/c and γ plots;
  - one or two page arrangements of these.
- [x] **Oscilloscope schematic:** a Fig. 2-style apparatus drawing with the pile at the current layer count, the signal split at A, the amplifier and discriminator triggering the sweep, the delay cable to the vertical input, the camera, and the counting photomultiplier and register. Each muon flashes the scintillator and pulses run down the chain. Show at least two placements next to the scope face.
- [x] **Live view:** variants for pace (real time at about 21 traces/s, or slowed), phosphor persistence, and a "Mask on" preview of the Fig. 4(c) view. Traces are mostly single pulses (Fig. 4a), with an occasional decay double pulse (Fig. 4b).
- [x] **Exposure:**
  - a sped-up build-up of a masked Exposure with a clock and counter;
  - the finished Fig. 5-style photo with the dotted hidden t = 0 line on the mask;
  - a graticule (1 µs major, 0.2 µs minor) that drags vertically only;
  - zoom and pan.
- [x] The prototype is committed on its own branch, not merged into the Tool. The instructor's verdict is recorded under `## Answer` in this file, and the spec's open points (live view, schematic placement, Detector setup layout) are updated to match. The verdict names the branch and commit, and the chosen variant for each open point.

## Answer

**Prototype:** branch `prototype/muon-decay-mockup`, commit `d2177c3`, file `tools/muons/prototype-mockup.html` (not merged into the Tool). Open it with `?section=setup|schematic|live|exposure&variant=A|B|C|D`.

**Instructor's verdict (2026-11-29):**

- **Detector setup layout:** variant B, *Toolbar + tabbed plots*. Site, iron stepper and readout sit in a toolbar; the side view is on the left; Range, v/c and γ share one large plot area under tabs.
- **Schematic placement:** variant A, *schematic beside the scope*, side by side with the live scope face.
- **Live view:** variant A, *real time* at about 21 traces/s with short persistence (~0.1 s), Mask on as a toggle.
- **Scope geometry, corrected from Fig. 4:**
  - The baseline is near the top and pulses go down.
  - Pulses are right triangles with a sharp left edge, 0.2 µs wide.
  - Decay pulses are 3 minor to 3 major divisions deep, more or less at random.
  - The mask hides the baseline and the whole start pulse.
  - The counting PM and the register count only the pulses below the mask edge (decay and false), never the start pulse.
  - No slit S: in the paper it only positioned the trace, and the Tool doesn't need it.
- **Exposure:** build-up, photo, dotted t = 0, vertical-only graticule, and zoom and pan had no changes requested.

The spec's open points (Detector setup layout, schematic placement, live view, slit S and the pulse shape) were updated to match.

## Comments
