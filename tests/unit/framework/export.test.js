// framework/v1/export.js: saving text as a file and copying it to the clipboard. Node has no DOM,
// so each test stands up the little the helpers touch: a document that makes elements and
// records clicks, and a navigator whose clipboard accepts or refuses.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { copyText, downloadText } from '../../../framework/v1/export.js';

/** A stand-in element: children, attributes, style, and the few methods the helpers call. */
function fakeElement(tag, doc) {
  const el = {
    tagName: tag.toUpperCase(), children: [], parentElement: null, style: {}, attrs: {},
    textContent: '', value: '', clicks: 0,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    append(...kids) { for (const k of kids) { k.parentElement = this; this.children.push(k); } },
    remove() {
      if (!this.parentElement) return;
      this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
      this.parentElement = null;
    },
    click() { this.clicks += 1; doc.clicked.push(this); },
    select() { doc.selected = this; },
    focus() { doc.activeElement = this; },
    closest(sel) {
      for (let e = this; e; e = e.parentElement) if (e.tagName === sel.toUpperCase()) return e;
      return null;
    },
  };
  return el;
}

let doc;
let urls;
const realURL = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };

beforeEach(() => {
  doc = { clicked: [], selected: null, copied: null, copyWorks: true };
  doc.createElement = (tag) => fakeElement(tag, doc);
  doc.body = fakeElement('body', doc);
  doc.activeElement = doc.body;
  doc.execCommand = (cmd) => {
    if (cmd !== 'copy' || !doc.copyWorks || !doc.selected?.parentElement) return false;
    doc.copied = doc.selected.value;
    return true;
  };
  globalThis.document = doc;
  urls = { made: [], revoked: [] };
  URL.createObjectURL = (blob) => { urls.made.push(blob); return `blob:${urls.made.length}`; };
  URL.revokeObjectURL = (url) => urls.revoked.push(url);
});

afterEach(() => {
  delete globalThis.document;
  Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
  URL.createObjectURL = realURL.create;
  URL.revokeObjectURL = realURL.revoke;
});

/** A navigator whose clipboard keeps what it is given, or refuses every write. */
function clipboard({ refuses = false } = {}) {
  const board = { text: null };
  const writeText = async (t) => {
    if (refuses) throw new DOMException('Write permission denied.', 'NotAllowedError');
    board.text = t;
  };
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText } }, configurable: true });
  return board;
}

test('copyText copies through the clipboard, says Copied!, and clears the status after 2.5 s', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const board = clipboard();
  const status = doc.createElement('span');
  assert.equal(await copyText('a,b\n1,2\n', status), true);
  assert.equal(board.text, 'a,b\n1,2\n');
  assert.equal(status.textContent, 'Copied!');
  t.mock.timers.tick(2499);
  assert.equal(status.textContent, 'Copied!');
  t.mock.timers.tick(1);
  assert.equal(status.textContent, '');
});

test('where the clipboard is refused, copyText copies from a textarea beside the status and removes it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  clipboard({ refuses: true });
  const row = doc.createElement('div');
  const status = doc.createElement('span');
  row.append(status);
  doc.body.append(row);
  assert.equal(await copyText('x,y\n', status), true);
  assert.equal(doc.copied, 'x,y\n');
  assert.equal(doc.selected.parentElement, null, 'the textarea is gone afterwards');
  assert.equal(doc.selected.tagName, 'TEXTAREA');
  assert.deepEqual(row.children, [status]);
  assert.equal(status.textContent, 'Copied!');
});

test('when neither way copies, copyText returns false and says Copy failed', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true }); // no clipboard: not a secure context
  doc.copyWorks = false;
  const status = doc.createElement('span');
  doc.body.append(status);
  assert.equal(await copyText('x', status), false);
  assert.equal(status.textContent, 'Copy failed');
  t.mock.timers.tick(2500);
  assert.equal(status.textContent, '');
});

test('with no status, the fallback textarea goes into the dialog holding focus, and focus comes back', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  clipboard({ refuses: true });
  const dialog = doc.createElement('dialog');
  const item = doc.createElement('button');
  dialog.append(item);
  doc.body.append(dialog);
  item.focus();
  let parentAtCopy;
  const exec = doc.execCommand;
  doc.execCommand = (cmd) => { parentAtCopy = doc.selected.parentElement; return exec(cmd); };
  assert.equal(await copyText('link'), true);
  assert.equal(parentAtCopy, dialog);
  assert.equal(doc.copied, 'link');
  assert.equal(doc.activeElement, item);
});

test('downloadText clicks a hidden download link to the text, removes it, and revokes the URL soon after', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  downloadText('readings.csv', 'a,b\n1,2\n', 'text/csv;charset=utf-8');
  assert.equal(urls.made.length, 1);
  const [blob] = urls.made;
  assert.equal(blob.type, 'text/csv;charset=utf-8');
  assert.equal(await blob.text(), 'a,b\n1,2\n');
  const [link] = doc.clicked;
  assert.equal(link.tagName, 'A');
  assert.equal(link.href, 'blob:1');
  assert.equal(link.download, 'readings.csv');
  assert.equal(link.hidden, true);
  assert.equal(link.parentElement, null, 'the link is removed after the click');
  assert.deepEqual(urls.revoked, []);
  t.mock.timers.tick(1000);
  assert.deepEqual(urls.revoked, ['blob:1']);
});
