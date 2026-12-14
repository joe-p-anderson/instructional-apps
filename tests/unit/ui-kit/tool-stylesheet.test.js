// toolStylesheet(url): the <link rel="stylesheet"> a Tool's Mode root carries. A stub document
// stands in for the DOM, since only createElement and setAttribute are touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toolStylesheet } from '../../../framework/v1/ui-kit.js';

test('toolStylesheet links the stylesheet at the given URL', () => {
  globalThis.document = {
    createElement: (tag) => ({ tagName: tag.toUpperCase(), attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {}, append() {} }),
  };
  try {
    const link = toolStylesheet(new URL('https://example.test/tools/muons/muons.css'));
    assert.equal(link.tagName, 'LINK');
    assert.deepEqual(link.attrs, { rel: 'stylesheet', href: 'https://example.test/tools/muons/muons.css' });
  } finally {
    delete globalThis.document;
  }
});
