// Build a lower-detail copy of the showroom model, preserving its node hierarchy.
const fs = require('node:fs');
const path = require('node:path');
const input = fs.readFileSync(path.join(__dirname, 'assets/bmw-m4.optimized.glb'));
const jsonLength = input.readUInt32LE(12);
const gltf = JSON.parse(input.subarray(20, 20 + jsonLength));
const bin = input.subarray(28 + jsonLength);
const oldViews = gltf.bufferViews, oldAccessors = gltf.accessors;
const views = [], accessors = [], chunks = [], groups = new Map();
let length = 0;
const cell = Number(process.env.MOBILE_MODEL_CELL || .045);
if (!(cell > 0 && cell <= .2)) throw Error('Invalid cell size');
function addView(bytes, target, stride) {
  const padding = (4 - length % 4) % 4;
  if (padding) { chunks.push(Buffer.alloc(padding)); length += padding; }
  const index = views.length;
  views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length,
    ...(target ? { target } : {}), ...(stride ? { byteStride: stride } : {}) });
  chunks.push(bytes); length += bytes.length;
  return index;
}
function read(index, i, channel = 0) {
  const a = oldAccessors[index], view = oldViews[a.bufferView];
  const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  const p = (view.byteOffset || 0) + (a.byteOffset || 0) + i * (view.byteStride || size * components) + channel * size;
  let value;
  switch (a.componentType) {
    case 5120: value = bin.readInt8(p); break;
    case 5121: value = bin.readUInt8(p); break;
    case 5122: value = bin.readInt16LE(p); break;
    case 5123: value = bin.readUInt16LE(p); break;
    case 5125: value = bin.readUInt32LE(p); break;
    case 5126: value = bin.readFloatLE(p); break;
    default: throw Error('Unsupported accessor');
  }
  if (a.normalized) {
    if (a.componentType === 5120) return Math.max(-1, value / 127);
    if (a.componentType === 5121) return value / 255;
    if (a.componentType === 5122) return Math.max(-1, value / 32767);
    if (a.componentType === 5123) return value / 65535;
  }
  return value;
}
function addAccessor(view, componentType, count, type, extra = {}) {
  const id = accessors.length;
  accessors.push({ bufferView: view, componentType, count, type, ...extra });
  return id;
}
let before = 0, after = 0;
for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
  if (primitive.targets || (primitive.mode ?? 4) !== 4) throw Error('Only static triangles are supported');
  const { POSITION: position, NORMAL: normal, TEXCOORD_0: uv } = primitive.attributes;
  if ([position, normal, uv].some(v => v === undefined)) throw Error('Missing vertex attribute');
  const materialName = gltf.materials[primitive.material]?.name || '';
  // Keep the exterior surfaces and glass intact to avoid cracks at panel seams.
  const exact = /meshes(zx|body|livery|black|windows|pillars)/i.test(materialName);
  const key = [position, normal, uv, exact].join(':');
  if (!groups.has(key)) groups.set(key, { position, normal, uv, exact, vertices: [], clusters: new Map(), remap: new Map(), primitives: [] });
  const group = groups.get(key);
  const count = primitive.indices === undefined ? oldAccessors[position].count : oldAccessors[primitive.indices].count;
  const indices = [];
  function vertex(old) {
    if (group.remap.has(old)) return group.remap.get(old);
    const p = [0,1,2].map(j => read(position, old, j));
    const grid = p.map(x => Math.round(x / cell));
    const n = [0,1,2].map(j => read(normal, old, j));
    const t = [0,1].map(j => read(uv, old, j));
    const cluster = (group.exact ? [...p, ...n, ...t] : [...grid, ...n.map(x => Math.round(x * 4)), ...t.map(x => Math.round(x * 32))]).join(',');
    let id = group.clusters.get(cluster);
    if (id === undefined) {
      id = group.vertices.length;
      group.vertices.push({ p, n, t });
      group.clusters.set(cluster, id);
    }
    group.remap.set(old, id);
    return id;
  }
  for (let i = 0; i + 2 < count; i += 3) {
    before++;
    const a = vertex(primitive.indices === undefined ? i : read(primitive.indices, i));
    const b = vertex(primitive.indices === undefined ? i+1 : read(primitive.indices, i+1));
    const c = vertex(primitive.indices === undefined ? i+2 : read(primitive.indices, i+2));
    if (a === b || b === c || a === c) continue;
    indices.push(a,b,c); after++;
  }
  if (!indices.length) throw Error('A mesh collapsed completely; reduce cell size');
  group.primitives.push({ primitive, indices });
}
for (const group of groups.values()) {
  const count = group.vertices.length;
  const positions = Buffer.alloc(count * 12), normals = Buffer.alloc(count * 4), uvs = Buffer.alloc(count * 8);
  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
  group.vertices.forEach(({p,n,t}, i) => {
    for (let j = 0; j < 3; j++) {
      positions.writeFloatLE(p[j], i*12+j*4);
      min[j] = Math.min(min[j], p[j]); max[j] = Math.max(max[j], p[j]);
      normals.writeInt8(Math.round(Math.max(-1, Math.min(1, n[j])) * 127), i*4+j);
    }
    for (let j = 0; j < 2; j++) uvs.writeFloatLE(t[j], i*8+j*4);
  });
  const attributes = {
    POSITION: addAccessor(addView(positions, 34962), 5126, count, 'VEC3', { min, max }),
    NORMAL: addAccessor(addView(normals, 34962, 4), 5120, count, 'VEC3', { normalized: true }),
    TEXCOORD_0: addAccessor(addView(uvs, 34962), 5126, count, 'VEC2'),
  };
  for (const { primitive, indices } of group.primitives) {
    const wide = count > 65535, data = Buffer.alloc(indices.length * (wide ? 4 : 2));
    indices.forEach((v, i) => wide ? data.writeUInt32LE(v, i*4) : data.writeUInt16LE(v, i*2));
    primitive.attributes = { ...attributes };
    primitive.indices = addAccessor(addView(data, 34963), wide ? 5125 : 5123, indices.length, 'SCALAR');
  }
}
for (const image of gltf.images || []) {
  if (image.bufferView === undefined) continue;
  const v = oldViews[image.bufferView], start = v.byteOffset || 0;
  image.bufferView = addView(bin.subarray(start, start + v.byteLength));
}
gltf.bufferViews = views; gltf.accessors = accessors; gltf.buffers = [{ byteLength: length }];
const raw = Buffer.from(JSON.stringify(gltf)), json = Buffer.alloc(Math.ceil(raw.length/4)*4, 32);
raw.copy(json);
const data = Buffer.concat(chunks), padded = Buffer.alloc(Math.ceil(data.length/4)*4);
data.copy(padded);
const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28+json.length+padded.length, 8);
header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
binHeader.writeUInt32LE(padded.length); binHeader.writeUInt32LE(0x004e4942, 4);
const output = Buffer.concat([header,json,binHeader,padded]);
fs.writeFileSync(path.join(__dirname, 'assets/bmw-m4.mobile.glb'), output);
console.log(`Mobile model: ${input.length} → ${output.length} bytes, ${before} → ${after} triangles`);
