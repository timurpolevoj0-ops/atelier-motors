const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
test('mobile model retains interactive panels and has a smaller download', () => {
  const mobile = fs.readFileSync(path.join(root, 'assets', 'bmw-m4.mobile.glb'));
  const full = fs.statSync(path.join(root, 'assets', 'bmw-m4.optimized.glb'));
  assert.ok(mobile.length < full.size * .75);
  const gltf = JSON.parse(mobile.subarray(20, 20 + mobile.readUInt32LE(12)));
  for (const name of ['Door_Front_Left', 'Door_Front_Right', 'Hood', 'Trunk']) {
    assert.ok(gltf.nodes.some(node => node.name === name), name);
  }
  assert.ok(gltf.materials.some(material => /engine/i.test(material.name)));
});
