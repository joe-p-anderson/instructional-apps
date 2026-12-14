// Framework v1: text out of the page, as a saved file or on the clipboard (DOM). The Tool (or the
// framework page) writes the text; these only carry it out.
//
//   downloadText(filename, text, type)   offers text as a file to save, through a hidden
//       <a download> to a Blob URL; type is its MIME type, e.g. 'text/csv;charset=utf-8' or
//       'application/json'
//   copyText(text, status?) -> Promise<boolean>   copies text, through the clipboard or, where
//       that is refused, a hidden textarea and execCommand('copy'); returns whether it copied.
//       With a status element, says "Copied!" or "Copy failed" in it and clears it after 2.5 s.

const STATUS_MS = 2500;
const REVOKE_MS = 1000; // long enough for the browser to start the download from the URL

export function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
}

const clearTimers = new WeakMap();

function say(status, words) {
  if (!status) return;
  status.textContent = words;
  clearTimeout(clearTimers.get(status));
  clearTimers.set(status, setTimeout(() => { status.textContent = ''; }, STATUS_MS));
}

export async function copyText(text, status) {
  let ok;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    ok = copyBySelection(text, status);
  }
  say(status, ok ? 'Copied!' : 'Copy failed');
  return ok;
}

// The older way, for where the clipboard is refused: select the text in a textarea and ask the
// page to copy it. The textarea goes beside the status (or into the dialog holding focus), not at
// the end of <body>: a modal dialog makes the rest of the page inert, and an inert textarea can't
// be selected, so a Tool in a dialog or the Task drawer would always fail.
function copyBySelection(text, status) {
  const active = document.activeElement;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('aria-hidden', 'true');
  ta.setAttribute('readonly', '');
  Object.assign(ta.style, { position: 'fixed', top: '0', left: '0', opacity: '0', pointerEvents: 'none' });
  (status?.parentElement ?? active?.closest?.('dialog') ?? document.body).append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand?.('copy') === true; } catch { ok = false; }
  ta.remove();
  active?.focus?.();
  return ok;
}
