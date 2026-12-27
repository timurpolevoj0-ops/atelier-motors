const test = require('node:test');
const assert = require('node:assert/strict');
const { composeLivery } = require('../livery-colors.cjs');

test('neutral and dark atlas pixels retain the body color', () => {
  const source = Uint8ClampedArray.from([27,27,27,255, 225,222,222,255, 0,0,0,0]);
  const result = new Uint8ClampedArray(source.length);
  composeLivery(source, result, [40,94,145]);
  assert.deepEqual([...result], [40,94,145,255, 40,94,145,255, 40,94,145,255]);
});
test('colored stripes remain visible over the body', () => {
  const source = Uint8ClampedArray.from([206,40,24,255]);
  const result = new Uint8ClampedArray(4);
  composeLivery(source, result, [40,94,145]);
  assert.deepEqual([...result], [...source]);
});
