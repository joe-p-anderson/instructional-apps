# Instructional apps

Static instructional apps, served as-is (no build). Tools are built on [framework v1](framework/v1/README.md).

## Tools

- [Vernier caliper](tools/vernier/): practise reading a 0.05 mm vernier caliper (outside, inside and depth measurements).
- [Least squares fitting](tools/least-squares/): linearize a physical model, fit a straight line by dragging its (m, b) handle, and judge it by SSE, R², residuals and error bars.
- [Electrostatics](tools/electrostatics/): a charged circular conductor in an applied field, with electric field, potential (probes P1/P2) and Gauss's law Modes.
- [Spacetime diagrams](tools/spacetime/): draw events, worldlines and rods in an Earth frame K and a rocket frame K′, with Lorentz-transformed coordinates, intervals and proper times.
- [Fourier Series](tools/fourier/) (PHY/EGR 3120): a Synthesis Mode that builds a periodic signal from its harmonics and watches the partial sum approach it as N grows, and an Analysis Mode that finds each coefficient as the net area of the signal times a test function, with its spectrum; an RC low-pass or high-pass filter can act on each harmonic's gain and phase in either Mode.
- [Phasors and Impedance](tools/phasors/) (PHY/EGR 3120): a Sum Mode that adds two same-frequency sinusoids A cos(ωt + φ) as phasors, drawn head-to-tail on the complex plane beside their curves in time, and a Circuit Mode for a series R, L and/or C loop: its impedance plane, rotating phasor plane with the KVL closure, time plot and schematic, with ω swept to the RC corner or the LC resonance. Every phasor and impedance reads out in a + jb and A∠φ° form.
- [Bands and Junctions](tools/semiconductors/) (PHY/EGR 3120): an Atoms Mode that brings N atoms (1, 2, 4 … many) together as a row of potential wells, splitting each atomic level into N levels that spread as the spacing shrinks and merge into bands with a gap at "many", beside the splitting plotted against the spacing with the real crystal spacing marked. Bulk and Junction Modes (a slab's filling and doping, the p–n junction) are placeholders for now.

## Activities

- [Conductor Properties](tools/electrostatics/activities/conductor-properties.html) (PHY 4300, electrostatics): the field, potential and charge of a conductor in electrostatic equilibrium, explained as modus tollens proofs.
- [Spacetime Diagrams](tools/spacetime/activities/lab10.html) (PHY 1200, spacetime): Lab 10's building the diagram and relativity of simultaneity, read by counting the rocket's tilted grid lines.
- [Frequency Domain: Fourier Series](tools/fourier/activities/fourier-series.html) (PHY/EGR 3120, fourier): build the square and triangle waves from their harmonics, compute a sine's and the square wave's coefficients by hand, then pass the square wave through the RC low-pass and high-pass filters, gain and phase in turn.
- [Phasors and Impedance](tools/phasors/activities/phasors-impedance.html) (PHY/EGR 3120, phasors): add two same-frequency sinusoids as phasors, hand-computing the resultant of two 90° apart and two 120° apart before it is revealed, then work series RC and RLC loops in stages (Z, then I, then each device voltage and the KVL closure), recognize V_C/V_in as the Fourier low-pass H, and sweep ω to resonance.
- [Energy Bands and Doping](tools/semiconductors/activities/energy-bands-and-doping.html) (PHY/EGR 3120, semiconductors): step N atoms up to many and squeeze the spacing to earn the bands and the gap, predict and then see that only a partly filled band carries current under a battery, compare insulator and semiconductor by E_g against kT, meet E_F as the 50% level of f(E) in the gap, and predict and then see where donors and acceptors move it, with the minority carriers thinning and the slab staying neutral.
- [The p–n Junction](tools/semiconductors/activities/pn-junction.html) (PHY/EGR 3120, semiconductors): predict, then join an n and a p slab and scrub the join timeline as the liquid spills until the exposed ions build a hill that stops it; read the equilibrium junction (fullness with position, depletion as exposed ions, ions → ρ → E → bend, balanced flow arrows), then, after a second prediction, apply forward and reverse bias: the depletion region narrows but keeps its ions, the reverse current is the minority film draining down the hill, and the photon energy is set by E_g.
