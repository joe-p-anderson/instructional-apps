// Persistence (framework v1): browser-storage autosave and `#s=` share links.
// No DOM, so it can be imported from Node. Used by the Tool host's Standalone mode
// and meant for Run autosave too.
//
// Share links follow spacetime's precedent: `#s=` + base64url(UTF-8 JSON).
//   shareHash(value)     -> '#s=...'
//   readShareHash(hash)  -> value, or null when the hash is not a readable share link
//
// Autosave stores JSON in a Storage-like object (localStorage in the browser by default):
//   standaloneStore(toolId, modeId, storage?) -> the store for one Tool's Mode in Standalone mode
//   runStore(activityId, storage?)            -> the store for an Activity's Run
//                                                (see runner.save()/restore())
//   nameStore(storage?)                       -> the site-wide student name, one key shared by
//                                                every Activity; load() gives a non-blank string or null
//   createStore(key, storage)                 -> a store under any other key
//   each store is { load(), save(value), clear() }
//   load() returns null when nothing usable is saved. save() returns true when the write
//   reached storage and false when it didn't (no storage, a private window, blocked storage
//   or a full quota), so the caller can show the save status. No method ever throws.
//   browserStorage() -> localStorage, or null where it is unavailable.
//
// An instance's saved form in Standalone mode (ADR 0006):
//   savedInstance(instance)          -> serialize() for a Tool with no Log, or
//                                       { serialized: serialize(), log: log.entries() } for one with a Log
//   restoreInstance(instance, saved) -> puts both back; a save from before the Tool had a Log
//                                       (a bare serialize()) restores the State and leaves the Log
//   The share link carries serialize() alone, never the Log.

export function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function standaloneStore(toolId, modeId, storage = browserStorage()) {
  return createStore(`fw1:standalone:${toolId}:${modeId}`, storage);
}

export function runStore(activityId, storage = browserStorage()) {
  return createStore(`fw1:run:${activityId}`, storage);
}

export function nameStore(storage = browserStorage()) {
  const store = createStore('fw1:name', storage);
  return {
    load() {
      const name = store.load();
      return typeof name === 'string' && name.trim() ? name : null;
    },
    save: store.save,
    clear: store.clear,
  };
}

export function createStore(key, storage) {
  return {
    load() {
      try {
        const raw = storage?.getItem(key);
        return raw == null ? null : JSON.parse(raw);
      } catch { return null; }
    },
    save(value) {
      if (!storage) return false;
      try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
    },
    clear() {
      try { storage?.removeItem(key); } catch { /* nothing to clear */ }
    },
  };
}

export function savedInstance(instance) {
  const serialized = instance.serialize();
  return instance.log ? { serialized, log: instance.log.entries() } : serialized;
}

export function restoreInstance(instance, saved) {
  const withLog = instance.log && isWithLog(saved);
  instance.restore(withLog ? saved.serialized : saved);
  if (withLog) instance.log.restore(saved.log);
}

function isWithLog(saved) {
  return !!saved && typeof saved === 'object' && Array.isArray(saved.log)
    && Object.keys(saved).every((k) => k === 'serialized' || k === 'log');
}

export function shareHash(value) {
  return '#s=' + encode(value);
}

export function readShareHash(hash) {
  const m = /^#s=(.+)$/.exec(hash ?? '');
  if (!m) return null;
  try { return decode(m[1]); } catch { return null; }
}

function encode(value) {
  let bin = '';
  for (const b of new TextEncoder().encode(JSON.stringify(value))) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decode(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('not base64url');
  let s = text.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
}
