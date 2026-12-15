// Electron Diffraction Tool: its registered Condition types (pure, no DOM; safe to import from
// Node). electron-diffraction.js re-exports them, and the Activity page passes them to the runner.
//
//   { type: 'ed-collector-reading', vTol?, phiTol? }   (reads the Log, ADR 0006)
//     Passes when the Davisson–Germer Mode's Log holds a Collector reading taken where the
//     collector is now: its V within vTol of the State's V (default 0: the same whole volt) and
//     its φ within phiTol of the State's phi (default 0.5°, one step of the Control). It never
//     judges the current, which the student typed. A λ Task pairs it with Conditions on V and φ,
//     so the reading is the one on the lobe whose angle the student's answers use.
//     Miss feedback names the student's own V and φ, never a key.

const fixed1 = (x) => String(Math.round(x * 10) / 10);

function edCollectorReading(c, state, info, { log }) {
  const vTol = c.vTol ?? 0;
  const phiTol = c.phiTol ?? 0.5;
  const { V, phi } = state;
  if (typeof V !== 'number' || typeof phi !== 'number') {
    return { pass: false, feedback: 'Can\'t judge this Condition: it needs the Davisson–Germer State V and phi.' };
  }
  const here = log.some((r) => Math.abs(r.V - V) <= vTol + 1e-9 && Math.abs(r.phi - phi) <= phiTol + 1e-9);
  return {
    pass: here,
    feedback: `No Collector reading at ${fixed1(V)} V with φ = ${fixed1(phi)}° yet: read the needle there, type the current and press Record, and leave the collector where it is.`,
  };
}
edCollectorReading.readsLog = true;

export const conditionTypes = Object.freeze({ 'ed-collector-reading': edCollectorReading });
