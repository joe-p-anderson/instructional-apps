# 08: Trajectories: sheet, Thomson atom and recoil

Spec: .scratch/rutherford/spec.md

**What to build:** The student can:
- fire a uniform sheet of parallel projectiles, showing how few come near the nucleus and the Coulomb shadow behind it;
- switch the target to a Thomson atom and find that nothing turns back;
- watch the target nucleus recoil, and switch between the Lab and CM frames, to see why a heavy beam can't backscatter off a light nucleus.

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] **Sheet:** the model gives N parallel trajectories evenly spaced in b across the visible range. The view plays them as an animated wavefront of particles leaving faint trails (ticket 02 Sheet C). With recoil, one target is drawn fixed at the origin; each path is its own two-body path in the chosen frame, and a note says "each path is a separate nucleus; recoil shown in Single shot".
- [ ] **Thomson atom:** target model Point nucleus (default) or Thomson atom, switched by a toggle in the toolbar above the view; switching animates the sphere collapsing to a point and back.
  - The atom is a uniform sphere of charge Ze at the element's atomic radius, with the electrons ignored.
  - The force is Coulomb outside the sphere and linear inside it; paths are integrated numerically.
  - No touching circle in Thomson mode.
- [ ] **Recoil:**
  - two-body motion integrated in the CM frame, with both bodies drawn;
  - a Lab/CM toggle, Lab by default;
  - lab θ includes the maximum lab angle for a heavier projectile.

  Readouts show θ in the current frame.
- [ ] **θ(b) plot:** follows the target model and the frame.
- [ ] **State:** Setup keys gain `model` (`point` | `thomson`) and `frame` (`lab` | `cm`); `thetaCM` is published.
- [ ] **Node tests:**
  - a sheet gives N evenly spaced b values;
  - for a Thomson atom with α on Au at a few MeV, the largest deflection over all b is a tiny fraction of a degree;
  - momentum is conserved along a two-body path;
  - lab θ never exceeds the maximum lab angle for a heavy beam;
  - lab and CM θ agree as the target mass → ∞.
