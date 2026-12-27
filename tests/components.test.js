const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const components = require('../component-data.cjs');

test('engine and brake specifications include manufacturer sources', () => {
  for (const component of Object.values(components)) {
    assert.match(component.source, /^https:\/\/(www\.bmw-m\.com|www\.press\.bmwgroup\.com|newsroom\.bmwgroup\.com)\//);
    assert.ok(component.name);
    assert.ok(component.specs?.length || component.variants);
  }
  assert.ok(components.engine.specs.some(([name, value]) => name === 'Модель' && value === 'BMW S58'));
  assert.ok(components.brakes.variants.compound.specs.some(([name, value]) => name === 'Передние диски' && value === '380 × 36 мм'));
  assert.ok(components.brakes.variants.ceramic.specs.some(([name, value]) => name === 'Передние диски' && value === '400 × 38 мм'));
});

test('the model contains the engine and caliper materials used for selection', () => {
  const file = fs.readFileSync(path.join(__dirname, '..', 'assets', 'bmw-m4.articulated.glb'));
  const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  const names = gltf.materials.map(material => material.name).join(' ');
  assert.match(names, /meshesengine51/i);
  assert.match(names, /caliper/i);
});
