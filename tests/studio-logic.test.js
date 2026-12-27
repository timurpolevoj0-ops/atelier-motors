const test = require('node:test');
const assert = require('node:assert/strict');
const { clamp, panelDegrees, placeLabels } = require('../studio-logic.cjs');

test('panel angles follow the selected opening and stay within limits', () => {
  assert.equal(panelDegrees('frontLeft', 0), 0);
  assert.equal(panelDegrees('frontLeft', .5), 27);
  assert.equal(panelDegrees('hood', 2), 38);
  assert.equal(panelDegrees('trunk', -1), 0);
  assert.equal(clamp(3, 0, 1), 1);
});

test('hotspot labels stay inside the stage and avoid each other', () => {
  const points = [
    { key: 'door', label: 'Дверь', x: 200, y: 180 },
    { key: 'hood', label: 'Капот', x: 202, y: 182 },
    { key: 'edge', label: 'Фары', x: 3, y: 160 },
    { key: 'top', label: 'Крыша', x: 100, y: 20 },
  ];
  const placed = placeLabels(points, 400, 320, false);
  assert.equal(placed.length, 1);
  assert.equal(placed[0].key, 'door');
  assert.equal(placeLabels(points, 400, 320, true).length, 1);
});
