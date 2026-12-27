const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('BMW M4 derivative contains separate interactive panels', () => {
  const file = fs.readFileSync(path.join(root, 'assets', 'bmw-m4.optimized.glb'));
  assert.equal(file.readUInt32LE(0), 0x46546c67);
  assert.equal(file.readUInt32LE(8), file.length);
  const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  for (const name of ['Door_Front_Left', 'Door_Front_Right', 'Hood', 'Trunk']) {
    assert.ok(gltf.nodes.some(node => node.name === name), name);
  }
  assert.equal(gltf.asset.extras.license.split(' ')[0], 'CC-BY-4.0');
  assert.ok(gltf.extensionsRequired.includes('KHR_mesh_quantization'));
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
    for (const index of Object.values(primitive.attributes)) assert.ok(gltf.accessors[index]);
    if (primitive.indices !== undefined) assert.ok(gltf.accessors[primitive.indices]);
  }
});

test('studio offers only the M4 and includes mobile controls', () => {
  const html = fs.readFileSync(path.join(root, 'studio.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'studio.css'), 'utf8');
  assert.match(html, /BMW M4/);
  assert.doesNotMatch(html, /BMW M5/);
  assert.match(html, /data-view="rear"/);
  assert.match(css, /position: sticky/);
});
