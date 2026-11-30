// Muon Time Dilation Tool: the signal flow on the apparatus schematic (after the paper's Fig. 2),
// as plain data with no drawing. schematic.js draws it.
//
// Legs (each a wire on the schematic): 'muon' (the muon's track down through the iron to the
// scintillator), 'pm' (the photomultiplier's pulse to the split at A), 'trigger' (A through the
// amplifier and discriminator to the scope's trigger input), 'delay' (A down the delay cable to
// the vertical input) and 'count' (the counting photomultiplier, which sees the unmasked face,
// to the register).
//
//   schedule(kind, t0) -> [{ pulse, leg, t0, dur }]   the legs one event's pulses run, in real ms
//       kind 'decay': the stopping muon's start pulse runs both branches but never reaches the
//       register (the mask hides it); the decay electron's pulse follows a moment later, runs
//       both branches, shows below the mask edge and runs on to the register.
//       kind 'false': a second muon crossing during the sweep; its pulse runs both branches and
//       is counted like a decay.
//       kind 'through': a muon that crosses the plastic without stopping (nearly every live
//       trace); its start pulse runs both branches and, hidden by the mask, never reaches the
//       register.
//   flowAt(segments, now) -> { dots: [{ pulse, leg, f }], flash, trigger, count, busy }
//       what shows at `now`: a dot a fraction f along each leg in flight, the scintillator
//       flashing, the trigger input lit (a sweep just started), the counting PM lit, and whether
//       anything is still moving (busy false: the schematic is still).
//   pointAlong(poly, f) -> [x, y]   the point a fraction f of the way along a polyline
//   makeRoom(flights, kind, max) -> flights | null   the pulses in flight ({ kind, ... }, oldest
//       first) with room for one more of `kind`: under max, unchanged; full, a through-going
//       muon is left off (null) and a decay or false pulse (rare, and the point) always shows,
//       the oldest pulse of any kind making way for it

export const LEG_MS = Object.freeze({ muon: 220, pm: 260, trigger: 520, delay: 820, count: 360 });
export const DECAY_GAP_MS = 380; // the start pulse to the decay pulse, slowed far past real µs
const FLASH_MS = 160;
const LIT_MS = 220;

function runFrom(pulse, t0, segs, { counted }) {
  const pmEnd = t0 + LEG_MS.pm;
  segs.push({ pulse, leg: 'pm', t0, dur: LEG_MS.pm });
  segs.push({ pulse, leg: 'trigger', t0: pmEnd, dur: LEG_MS.trigger });
  segs.push({ pulse, leg: 'delay', t0: pmEnd, dur: LEG_MS.delay });
  if (counted) segs.push({ pulse, leg: 'count', t0: pmEnd + LEG_MS.delay, dur: LEG_MS.count });
}

export function schedule(kind, t0) {
  const segs = [];
  const first = kind === 'false' ? 'false' : 'start';
  segs.push({ pulse: first, leg: 'muon', t0, dur: LEG_MS.muon });
  const hit = t0 + LEG_MS.muon;
  if (kind === 'false') {
    runFrom('false', hit, segs, { counted: true });
  } else if (kind === 'through') {
    runFrom('start', hit, segs, { counted: false });
  } else {
    runFrom('start', hit, segs, { counted: false });
    runFrom('decay', hit + DECAY_GAP_MS, segs, { counted: true });
  }
  return segs;
}

export function flowAt(segments, now) {
  const dots = [];
  let flash = false; let trigger = false; let count = false; let busy = false;
  for (const s of segments) {
    const end = s.t0 + s.dur;
    if (now >= s.t0 && now < end) {
      dots.push({ pulse: s.pulse, leg: s.leg, f: (now - s.t0) / s.dur });
      if (s.leg === 'count') count = true;
    }
    if (s.leg === 'pm' && now >= s.t0 && now < s.t0 + FLASH_MS) flash = true;
    if (s.leg === 'trigger' && now >= end && now < end + LIT_MS) trigger = true;
    if (now < Math.max(end + LIT_MS, s.t0 + FLASH_MS)) busy = true;
  }
  return { dots, flash, trigger, count, busy };
}

export function pointAlong(poly, f) {
  const lens = poly.slice(1).map((p, i) => Math.hypot(p[0] - poly[i][0], p[1] - poly[i][1]));
  let d = Math.max(0, Math.min(1, f)) * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i += 1) {
    if (d <= lens[i] || i === lens.length - 1) {
      const u = lens[i] ? Math.min(1, d / lens[i]) : 0;
      return [poly[i][0] + (poly[i + 1][0] - poly[i][0]) * u, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * u];
    }
    d -= lens[i];
  }
  return [...poly[0]];
}

export function makeRoom(flights, kind, max) {
  if (flights.length < max) return flights;
  if (kind === 'through') return null;
  return flights.slice(flights.length - max + 1);
}
