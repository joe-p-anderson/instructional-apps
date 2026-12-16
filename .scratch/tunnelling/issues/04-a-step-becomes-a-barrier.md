# 04: A step becomes a barrier

Spec: [spec.md](../spec.md)

**What to build:** A student switches from Step to Barrier and sees the tail that reaches the far side go on as a travelling wave, weaker but with the same wavelength. Widening the barrier shrinks it. The layout follows [ticket 01's verdict](01-mockup-step-and-barrier.md).

**Blocked by:** 03 (A wave meets a step)

**Status:** ready-for-agent

- [ ] Step and Barrier are a Control. Barrier adds a width Control, L, in nm, which is hidden for a step.
- [ ] The transmitted wave is drawn with the incident wavelength, and stays readable when faint, in the way chosen in ticket 01.
- [ ] The parts, their flux boxes, T and R work for the barrier, with E below, at and above V₀.
- [ ] The engine uses the exact solution, not the e^(−2κL) approximation.
- [ ] Engine tests: T matches the spec's table at E = 3 eV and V₀ = 5 eV for L from 0.1 to 0.5 nm.
- [ ] Engine tests: ψ and its slope are continuous at both edges, T + R = 1, and T passes smoothly through E = V₀ from both sides.
- [ ] Engine tests: the transmitted wavelength equals the incident one.
- [ ] `L` joins the State, and a share link and a reload restore it.
- [ ] The e2e test switches to Barrier and changes the width.
