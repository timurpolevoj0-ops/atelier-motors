const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('both pages support device widths and safe areas', () => {
  for (const page of ['index.html', 'studio.html']) assert.match(read(page), /width=device-width[^"]*viewport-fit=cover/);
  assert.match(read('mobile.css'), /safe-area-inset-bottom/);
  assert.match(read('studio.css'), /touch-action: pan-y !important/);
  assert.match(read('studio.css'), /touch-action: none !important/);
});

test('every component is available from the studio shortcuts', () => {
  const components = require('../component-data.cjs');
  const html = read('studio.html');
  for (const key of Object.keys(components)) assert.ok(html.includes('data-component="' + key + '"'), key);
});
