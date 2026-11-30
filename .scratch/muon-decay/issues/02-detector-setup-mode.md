# 02: Tool tracer: Detector setup Mode, end to end

Spec: .scratch/muon-decay/spec.md

**What to build:** A new Tool, `muons` ("Muon Time Dilation"), opens in Standalone mode on its Detector setup tab. The student chooses a Site and stacks iron one 3-in layer at a time. The range–energy plot shows which muons stop in the plastic, shaded as the Energy band. The v/c and γ plots let them turn that band into speeds and a time-dilation factor. The Oscilloscope tab exists but is a placeholder.

This ticket lays the end-to-end path every later ticket builds on: the pure muon engine, the Tool contract with two Modes, State, the Standalone page, the listings and the Playwright file.

**Blocked by:** 01 (layout and plot style follow the mockup verdict)

**Status:** done

- [ ] A pure muon engine module, with no DOM:
  - range(E) for muons in iron from the PDG CSDA table (Groom, Mokhov and Striganov), interpolated in log–log, and its inverse E(range);
  - the Energy band for an iron thickness, with the plastic as about 30 g/cm² iron-equivalent;
  - v/c and γ from E (E in units of m_μc²).
- [ ] The Tool follows the framework v1 contract with panel layout `side` and Modes `setup` ("Detector setup") and `scope` ("Oscilloscope", placeholder for now). It can be mounted several times on one page.
- [ ] Detector setup Controls: a Site selector (Mt. Washington / Cambridge) and an iron stepper of 0–16 layers. The readout shows the thickness in ft and g/cm².
- [ ] Displays, as the mockup decided:
  - the side view of the pile over the scintillator and photomultiplier;
  - the range–energy plot with a second axis in joules, the iron and iron-plus-plastic lines, and the Energy band shaded;
  - the v/c plot and the γ plot against E/m_μc².
- [ ] The band's E, v/c and γ are **not** printed anywhere on the page.
- [ ] State publishes `site`, `layers` (the Setup keys), `ironGcm2`, `ironFt`, `Elo`, `Ehi`, `vlo`, `vhi`, `gammaLo` and `gammaHi`. A share link restores the Site and layers.
- [ ] **Site**, **Energy band**, **Exposure** and **Reading** are added to GLOSSARY.md, with an _Avoid_ note against "run".
- [ ] The Standalone page exists. The Tool is in the tool list and is listed under PHY 2300 in the root index and the README.
- [ ] The Display never scrolls, drawn text is at least 13 px, and the Tool is added to the display-fit spec's list.
- [ ] Node tests:
  - range(E) matches the table at its tabulated points, and E(range(E)) round-trips;
  - 600 g/cm² of iron gives E_lo ≈ 10.0 and E_hi ≈ 10.5 m_μc², and v/c ≈ 0.9950–0.9954;
  - at E = 10, v/c = 0.99499 and γ = 10.
- [ ] The Standalone Playwright file is created:
  - both Mode tabs load and the page title is right;
  - stepping the iron changes the thickness readout, and State publishes a band.

## Comments

- 2026-11-30: resolved on integration branch `muons`, merged at 7b47686; code-review fixes merged at 439a856 (side layout, no Exposure persistence, per instructor).
