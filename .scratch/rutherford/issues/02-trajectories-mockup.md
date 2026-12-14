# 02: Mockup: Trajectories Mode

Spec: .scratch/rutherford/spec.md

**What to build:** A throwaway prototype page that the instructor opens to decide how the Trajectories Mode looks and behaves before it is built. It shows variants where a choice is open. The physics can be rough, but hyperbolas should look right. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] **View:**
  - a continuous zoom from about 1 Å down to a few fm;
  - a scale bar that follows the zoom;
  - the b control's range following the zoom.
- [x] **Single shot:** drag b, fire one projectile, draw its path. b, θ and r_min are shown as readouts.
- [x] **Sheet:** a uniform set of parallel trajectories across the visible b range, showing the Coulomb shadow behind the nucleus.
- [x] **Touching:** the touching-radius circle, a path that ends at the surface, and the flag "reaches the nucleus: Rutherford no longer applies".
- [x] **Thomson atom:** a uniform sphere at the atomic radius, with paths that barely deflect. Show how the sphere and the point nucleus switch.
- [x] **Recoil:** the target moving on screen, with a Lab/CM toggle. Show ¹⁶O on C (no backscatter in the lab frame) as an example.
- [x] **θ(b) plot,** with the current shot as a dot. Show at least two placements beside the view.
- [x] **Controls:** beam, target nucleus, K (0.5–100 MeV), target model, frame, and shot type.
- [x] **Layout:** how it all fits the `side` Panel layout.
- [x] The prototype is committed on its own branch, not merged into the Tool. The instructor's verdict is recorded under `## Answer` in this file, and the spec's Trajectories Mode section is updated to match.

## Answer

Instructor's verdict, 2026-12-13. Prototype: branch `prototype/rutherford-trajectories-mockup`, commit `dc672f4` (`tools/rutherford/prototype-trajectories-mockup.html`, not merged). The spec's Trajectories Mode section now matches.

| Open point | Choice |
|---|---|
| View & zoom | **B**: plain scroll wheel (or trackpad pinch) over the view, and + / − buttons top-right on the view. The framework page doesn't scroll, so the wheel takes nothing away. The view always centres on the target's starting position and zooms about it; no panning. b's drag range is the visible half-height and b clamps into it when zooming. |
| Single shot | **B**: drag the projectile on the view to set b; releasing fires. Added in review: a typed **b field** (fm) beside **Fire** in the Controls column. Typing moves the handle without firing; Enter in the field or Fire fires; dragging updates the field live. The field and Fire are the keyboard route, so the on-view handle is mouse and touch only. A typed b larger than the visible half-height zooms the view out just enough to show it; a small b is accepted at any zoom. The field replaces the b readout. |
| Sheet | **C**: an animated wavefront of particles across the visible b range, leaving faint trails. With recoil, one target is drawn fixed at the origin, standing in for many; each path is its own correct two-body path in the chosen frame, and a note says "each path is a separate nucleus; recoil shown in Single shot". |
| Touching | **A**: a flag banner top-centre over the view. Added in review: a shot that touches ends with a solid projectile disk, touching the nucleus disk. R = 1.2(A_beam^⅓ + A_target^⅓) + 2 fm stays as specified (shared with the nature engine); to make the disks meet, each nucleus is drawn with radius 1.2 A^⅓ + 1 fm, so the two drawn radii sum to R. The projectile is a dot in flight and a disk only when it touches. The dashed circle stays, labelled "touching distance R = … fm". |
| Thomson atom | **B**: switching animates the sphere collapsing to a point (and back). The toggle moved to the toolbar (see Layout). |
| Recoil | **A**: a Lab / CM toggle, Lab by default. |
| θ(b) plot | **C**: an inset bottom-right over the view, with the current shot as a dot. It has a collapse button that shrinks it to a small "θ(b)" tab; it starts open and the choice persists across zoom and shots. |
| Layout | **B**: a toolbar above the view with model (Point nucleus / Thomson atom), frame (Lab / CM) and shot (Single / Sheet). On the view: + / − top-right, the touching banner top-centre, the scale bar bottom-centre, the θ(b) inset bottom-right; the left edge stays clear for the drag handle. Controls column: beam, target, K, the b field, Fire, and the θ and r_min readouts. |
