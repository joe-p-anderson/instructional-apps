# 02: Mockup: Trajectories Mode

Spec: .scratch/rutherford/spec.md

**What to build:** A throwaway prototype page that the instructor opens to decide how the Trajectories Mode looks and behaves before it is built. It shows variants where a choice is open. The physics can be rough, but hyperbolas should look right. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] **View:**
  - a continuous zoom from about 1 Å down to a few fm;
  - a scale bar that follows the zoom;
  - the b control's range following the zoom.
- [ ] **Single shot:** drag b, fire one projectile, draw its path. b, θ and r_min are shown as readouts.
- [ ] **Sheet:** a uniform set of parallel trajectories across the visible b range, showing the Coulomb shadow behind the nucleus.
- [ ] **Touching:** the touching-radius circle, a path that ends at the surface, and the flag "reaches the nucleus: Rutherford no longer applies".
- [ ] **Thomson atom:** a uniform sphere at the atomic radius, with paths that barely deflect. Show how the sphere and the point nucleus switch.
- [ ] **Recoil:** the target moving on screen, with a Lab/CM toggle. Show ¹⁶O on C (no backscatter in the lab frame) as an example.
- [ ] **θ(b) plot,** with the current shot as a dot. Show at least two placements beside the view.
- [ ] **Controls:** beam, target nucleus, K (0.5–100 MeV), target model, frame, and shot type.
- [ ] **Layout:** how it all fits the `side` Panel layout.
- [ ] The prototype is committed on its own branch, not merged into the Tool. The instructor's verdict is recorded under `## Answer` in this file, and the spec's Trajectories Mode section is updated to match.
