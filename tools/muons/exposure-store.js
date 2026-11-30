// Muon Time Dilation Tool: where the Oscilloscope Mode keeps its Exposures between visits (no DOM).
//
// The Standalone host autosaves serialize() and puts the same value in the share link, so the
// Exposures (event lists, graticule offsets, Readings) can't go in serialize() without making the
// URL long. The Mode keeps them in a store of its own, under EXPOSURES_KEY, built with the
// framework's createStore; serialize() keeps only the Setup keys.
//
//   EXPOSURES_KEY                      'fw1:standalone:muons:scope:exposures'
//   exposureStore(storage?) -> { load() -> exposures, save(exposures) -> boolean, clear() }
//       storage is localStorage by default (browserStorage()); pass any Storage-like object, or
//       null for none. load() gives [] when nothing usable is saved, and drops any entry it
//       can't read (see readExposure).
//   readExposure(v) -> { id, site, layers, minutes, counter, events, gratY, readings } or null

import { browserStorage, createStore } from '../../framework/v1/persistence.js';
import { readLayers, readSite } from './engine.js';
import { EXPOSURE_MINUTES } from './exposure.js';
import { GRATICULE } from './face.js';

export const EXPOSURES_KEY = 'fw1:standalone:muons:scope:exposures';

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const count = (v) => (Number.isInteger(v) && v >= 0 ? v : null);

function readEvent(e) {
  if (!e || !finite(e.wall) || !finite(e.t) || !finite(e.depth)) return null;
  return { wall: e.wall, t: e.t, kind: e.kind === 'false' ? 'false' : 'decay', depth: e.depth };
}

export function readExposure(v) {
  if (!v || typeof v !== 'object') return null;
  const id = count(v.id); const site = readSite(v.site); const layers = readLayers(v.layers);
  const minutes = EXPOSURE_MINUTES.includes(v.minutes) ? v.minutes : null;
  const counter = count(v.counter);
  if (!id || site === null || layers === null || minutes === null || counter === null || !Array.isArray(v.events)) return null;
  const events = v.events.map(readEvent);
  if (events.includes(null)) return null;
  const gratY = finite(v.gratY) ? Math.min(GRATICULE.max, Math.max(GRATICULE.min, v.gratY)) : GRATICULE.y;
  const readings = Array.isArray(v.readings) ? v.readings.map((r) => (finite(r) ? r : null)) : [];
  return { id, site, layers, minutes, counter, events, gratY, readings };
}

export function exposureStore(storage = browserStorage()) {
  const store = createStore(EXPOSURES_KEY, storage);
  return {
    load() {
      const saved = store.load();
      if (!Array.isArray(saved)) return [];
      const seen = new Set();
      return saved.map(readExposure).filter((e) => e && !seen.has(e.id) && seen.add(e.id));
    },
    save: (exposures) => store.save(exposures),
    clear: store.clear,
  };
}
