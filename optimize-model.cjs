// Compact the static showroom GLB while retaining its node hierarchy and positions.
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const input = process.argv[2] || path.join(__dirname, '..', 'atelier-motors-model-archive', 'bmw-m4.articulated.glb');
const output = process.argv[3] || 'assets/bmw-m4.optimized.glb';
const file = fs.readFileSync(input);
if (file.toString('ascii', 0, 4) !== 'glTF' || file.readUInt32LE(4) !== 2) throw Error('Expected GLB 2');
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
const bin = file.subarray(28 + jsonLength);
if (gltf.buffers.length !== 1 || gltf.animations || gltf.skins) throw Error('Unsupported GLB features');
const oldViews = gltf.bufferViews, oldAccessors = gltf.accessors;
const views = [], accessors = [], chunks = [], seen = new Map(), remapped = new Map();
let length = 0;
const sizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const dimensions = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function addView(bytes, target) {
  const hash = crypto.createHash('sha256').update(bytes).digest('hex') + ':' + (target || 0);
  if (seen.has(hash)) return seen.get(hash);
  const pad = (4 - length % 4) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); length += pad; }
  const index = views.length;
  views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target ? { target } : {}) });
  chunks.push(bytes); length += bytes.length; seen.set(hash, index);
  return index;
}
function accessor(index, semantic) {
  const key = index + ':' + semantic;
  if (remapped.has(key)) return remapped.get(key);
  const a = oldAccessors[index], view = oldViews[a.bufferView];
  const size = sizes[a.componentType] * dimensions[a.type];
  if (!view || view.buffer !== 0 || !size || a.sparse) throw Error('Unsupported accessor');
  const start = (view.byteOffset || 0) + (a.byteOffset || 0), stride = view.byteStride || size;
  let bytes, result = { ...a };
  delete result.byteOffset;
  if (semantic === 'NORMAL' && a.componentType === 5126 && a.type === 'VEC3') {
    // Signed normalized bytes are supported by KHR_mesh_quantization.
    // Four-byte stride keeps each vertex aligned as required by glTF.
    bytes = Buffer.alloc(a.count * 4);
    for (let i = 0; i < a.count; i++) {
      for (let j = 0; j < 3; j++) {
        const n = Math.max(-1, Math.min(1, bin.readFloatLE(start + i * stride + j * 4)));
        bytes.writeInt8(Math.round(n * 127), i * 4 + j);
      }
    }
    result.componentType = 5120; result.normalized = true;
    delete result.min; delete result.max;
    result.bufferView = addView(bytes, 34962);
    views[result.bufferView].byteStride = 4;
  } else if (semantic === 'INDICES' && a.componentType === 5125) {
    let max = 0;
    for (let i = 0; i < a.count; i++) max = Math.max(max, bin.readUInt32LE(start + i * stride));
    const narrow = max <= 65535;
    bytes = Buffer.alloc(a.count * (narrow ? 2 : 4));
    for (let i = 0; i < a.count; i++) {
      const n = bin.readUInt32LE(start + i * stride);
      if (narrow) bytes.writeUInt16LE(n, i * 2); else bytes.writeUInt32LE(n, i * 4);
    }
    result.componentType = narrow ? 5123 : 5125;
    result.bufferView = addView(bytes, 34963);
  } else {
    bytes = Buffer.alloc(a.count * size);
    for (let i = 0; i < a.count; i++) bin.copy(bytes, i * size, start + i * stride, start + i * stride + size);
    result.bufferView = addView(bytes, semantic === 'INDICES' ? 34963 : 34962);
  }
  const next = accessors.length; accessors.push(result); remapped.set(key, next);
  return next;
}
for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
  if (primitive.targets || primitive.extensions) throw Error('Unsupported primitive');
  for (const [semantic, index] of Object.entries(primitive.attributes)) primitive.attributes[semantic] = accessor(index, semantic);
  if (primitive.indices !== undefined) primitive.indices = accessor(primitive.indices, 'INDICES');
}
for (const image of gltf.images || []) {
  if (image.bufferView === undefined) continue;
  const view = oldViews[image.bufferView], start = view.byteOffset || 0;
  image.bufferView = addView(bin.subarray(start, start + view.byteLength));
}
for (const name of ['extensionsUsed', 'extensionsRequired']) {
  gltf[name] = [...new Set([...(gltf[name] || []), 'KHR_mesh_quantization'])];
}
gltf.bufferViews = views; gltf.accessors = accessors; gltf.buffers = [{ byteLength: length }];
const rawJson = Buffer.from(JSON.stringify(gltf)), json = Buffer.alloc(Math.ceil(rawJson.length / 4) * 4, 0x20);
rawJson.copy(json);
const binary = Buffer.concat(chunks), padded = Buffer.alloc(Math.ceil(binary.length / 4) * 4);
binary.copy(padded);
const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + json.length + padded.length, 8);
header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
binHeader.writeUInt32LE(padded.length); binHeader.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(output, Buffer.concat([header, json, binHeader, padded]));
console.log(`${input} → ${output}: ${file.length} → ${28 + json.length + padded.length} bytes`);
