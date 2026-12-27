const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

for (const name of ['bmw-m4.optimized.glb', 'bmw-m4.mobile.glb']) test(name + ' has valid aligned accessors and triangle indices', () => {
  const file = fs.readFileSync(path.join(__dirname, '..', 'assets', name));
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + jsonLength));
  const binary = file.subarray(28 + jsonLength);
  const sizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const dimensions = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  assert.ok(gltf.buffers[0].byteLength <= binary.length);
  for (const accessor of gltf.accessors) {
    const view = gltf.bufferViews[accessor.bufferView];
    const size = sizes[accessor.componentType] * dimensions[accessor.type];
    const stride = view.byteStride || size, offset = accessor.byteOffset || 0;
    assert.equal((view.byteOffset || 0) % 4, 0);
    assert.ok(offset + (accessor.count - 1) * stride + size <= view.byteLength);
    assert.ok((view.byteOffset || 0) + view.byteLength <= binary.length);
  }
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
    const positions = gltf.accessors[primitive.attributes.POSITION];
    for (const index of Object.values(primitive.attributes)) assert.equal(gltf.accessors[index].count, positions.count);
    if (primitive.indices === undefined) continue;
    const accessor = gltf.accessors[primitive.indices], view = gltf.bufferViews[accessor.bufferView];
    const size = sizes[accessor.componentType], start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
    for (let i = 0; i < accessor.count; i++) {
      assert.ok(binary.readUIntLE(start + i * (view.byteStride || size), size) < positions.count);
    }
  }
});
