// Build an articulated derivative of the bundled SRT Performance BMW M4.
// The original GLB remains unchanged. Coordinates below are in its mesh space.
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, 'assets');
const input = fs.readFileSync(path.join(dir, 'bmw-m4.glb'));
const jsonLength = input.readUInt32LE(12);
const gltf = JSON.parse(input.subarray(20, 20 + jsonLength).toString());
const binStart = 20 + jsonLength + 8;
const bin = input.subarray(binStart, binStart + input.readUInt32LE(binStart - 8));
const additions = [];
let offset = bin.length;
const panelPoints = { Door_Front_Left:[], Door_Front_Right:[], Hood:[], Trunk:[] };
function accessor(index) {
  const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView];
  const bytes = {5121:1, 5123:2, 5125:4, 5126:4}[a.componentType];
  const size = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4}[a.type];
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  return { count:a.count, get(i, j=0) {
    const p = start + i*(view.byteStride || bytes*size) + j*bytes;
    return a.componentType === 5126 ? bin.readFloatLE(p) : bytes === 4 ? bin.readUInt32LE(p) : bytes === 2 ? bin.readUInt16LE(p) : bin.readUInt8(p);
  }};
}
function indexAccessor(indices) {
  const data = Buffer.alloc(indices.length * 4);
  indices.forEach((v,i) => data.writeUInt32LE(v, i*4));
  const view = gltf.bufferViews.push({buffer:0, byteOffset:offset, byteLength:data.length, target:34963}) - 1;
  additions.push(data);
  offset += data.length;
  return gltf.accessors.push({bufferView:view, componentType:5125, count:indices.length, type:'SCALAR'}) - 1;
}
function floatAccessor(values, size, type, isPosition = false) {
  const data = Buffer.alloc(values.length * 4);
  const min = Array(size).fill(Infinity), max = Array(size).fill(-Infinity);
  values.forEach((v,i) => {
    data.writeFloatLE(v, i*4);
    min[i%size] = Math.min(min[i%size],v); max[i%size] = Math.max(max[i%size],v);
  });
  const view = gltf.bufferViews.push({buffer:0, byteOffset:offset, byteLength:data.length, target:34962})-1;
  additions.push(data); offset += data.length;
  const a = {bufferView:view, componentType:5126, count:values.length/size, type};
  if (isPosition) { a.min=min; a.max=max; }
  return gltf.accessors.push(a)-1;
}
function hull(points, axes) {
  const pts = [...new Map(points.map(p => {
    const q=[p[axes[0]],p[axes[1]]]; return [q.join(','),q];
  })).values()].sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function half(list) {
    const out=[];
    for(const p of list) {
      while(out.length>1 && cross(out.at(-2),out.at(-1),p)<=0) out.pop();
      out.push(p);
    }
    return out.slice(0,-1);
  }
  return [...half(pts),...half([...pts].reverse())];
}
function hullPlanes(points, axes, padding) {
  const polygon=hull(points,axes);
  if(polygon.length<3) throw new Error('Missing panel boundary');
  return polygon.map((a,i)=>{
    const b=polygon[(i+1)%polygon.length], dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
    return p => (dx*(p[axes[1]]-a[1])-dy*(p[axes[0]]-a[0]))/length + padding;
  });
}
function clip(poly, plane, positive) {
  const out=[];
  if(!poly.length) return out;
  let a=poly.at(-1), da=plane(a.p)*(positive?1:-1);
  for(const b of poly) {
    const db=plane(b.p)*(positive?1:-1);
    if((da>=0)!==(db>=0)) {
      const t=da/(da-db);
      const mix=(x,y)=>x.map((v,i)=>v+(y[i]-v)*t);
      out.push({p:mix(a.p,b.p), n:mix(a.n,b.n), uv:mix(a.uv,b.uv)});
    }
    if(db>=0) out.push(b);
    a=b; da=db;
  }
  return out;
}
function splitWrap(node, mesh, primitive) {
  const pos=accessor(primitive.attributes.POSITION), normal=accessor(primitive.attributes.NORMAL);
  const uv=accessor(primitive.attributes.TEXCOORD_0), ind=accessor(primitive.indices);
  const volumes = [
    ['Door_Front_Left', [...hullPlanes(panelPoints.Door_Front_Left,[1,2],.035), p=>282.7-p[0]]],
    ['Door_Front_Right', [...hullPlanes(panelPoints.Door_Front_Right,[1,2],.035), p=>p[0]-288.7]],
    ['Hood', [...hullPlanes(panelPoints.Hood,[0,1],.035), p=>p[2]+4.4, p=>-2.7-p[2]]],
    ['Trunk', [...hullPlanes(panelPoints.Trunk,[0,1],.035), p=>p[2]+5.0, p=>-2.6-p[2]]],
  ];
  const buckets=Object.fromEntries(['Fixed',...volumes.map(([n])=>n)].map(n=>[n,{p:[],n:[],uv:[]}]));
  function vertex(i) {
    return {p:[0,1,2].map(j=>pos.get(i,j)), n:[0,1,2].map(j=>normal.get(i,j)), uv:[0,1].map(j=>uv.get(i,j))};
  }
  function emit(name,poly) {
    const out=buckets[name];
    for(let i=1;i+1<poly.length;i++) for(const v of [poly[0],poly[i],poly[i+1]]) {
      out.p.push(...v.p); out.n.push(...v.n); out.uv.push(...v.uv);
    }
  }
  for(let i=0;i<ind.count;i+=3) {
    let remaining=[[vertex(ind.get(i)),vertex(ind.get(i+1)),vertex(ind.get(i+2))]];
    for(const [name,planes] of volumes) {
      const next=[];
      for(const poly of remaining) {
        let inside=poly;
        for(const plane of planes) {
          const outside=clip(inside,plane,false);
          if(outside.length>=3) next.push(outside);
          inside=clip(inside,plane,true);
          if(inside.length<3) break;
        }
        if(inside.length>=3) emit(name,inside);
      }
      remaining=next;
    }
    remaining.forEach(poly=>emit('Fixed',poly));
  }
  for(const [name,b] of Object.entries(buckets)) {
    if(!b.p.length) continue;
    const p={...primitive, attributes:{
      POSITION:floatAccessor(b.p,3,'VEC3',true),
      NORMAL:floatAccessor(b.n,3,'VEC3'),
      TEXCOORD_0:floatAccessor(b.uv,2,'VEC2'),
    }};
    delete p.indices;
    const id=gltf.meshes.push({...mesh,primitives:[p]})-1;
    if(name==='Fixed') node.mesh=id;
    else {
      const part={...node,name,mesh:id}; delete part.children;
      gltf.nodes[3].children.push(gltf.nodes.push(part)-1);
    }
  }
}
function classify(min, max, meshId) {
  const [x0,y0,z0] = min, [x1,y1,z1] = max;
  if (meshId === 2 && y0 >= -162.1 && y0 <= -161.7 && y1 >= -156.3 && y1 <= -155.9 && x1-x0 > 5.5 && z0 < -4) return 'Hood';
  if (meshId === 2 && y0 >= -175.1 && y0 <= -174.6 && y1 >= -172.9 && y1 <= -172.4 && x1-x0 > 4 && z0 < -4.4) return 'Trunk';
  if (y0 >= -167.8 && y1 <= -161.65 && z0 >= -5.55 && z1 <= -1.1) {
    if (x1 <= 283.55) return 'Door_Front_Left';
    if (x0 >= 287.85) return 'Door_Front_Right';
  }
  return 'Fixed';
}
const originalNodes = gltf.nodes.length;
let total = 0;
for (let nodeId = 4; nodeId <= 30; nodeId++) {
  const node = gltf.nodes[nodeId];
  if (node.mesh === undefined) continue;
  const mesh = gltf.meshes[node.mesh];
  if (mesh.primitives.length !== 1) continue;
  const primitive = mesh.primitives[0];
  if (primitive.indices === undefined || (primitive.mode ?? 4) !== 4) continue;
  if (node.mesh === 24) { splitWrap(node,mesh,primitive); continue; }
  const pos = accessor(primitive.attributes.POSITION), ind = accessor(primitive.indices);
  const parent = Int32Array.from({length:pos.count}, (_,i)=>i);
  function root(i) { while(parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }
  function join(a,b) { a=root(a); b=root(b); if(a!==b) parent[b]=a; }
  const welded = new Map();
  for(let i=0;i<pos.count;i++) {
    const key = [0,1,2].map(j=>Math.round(pos.get(i,j)*10000)).join(',');
    if(welded.has(key)) join(i,welded.get(key)); else welded.set(key,i);
  }
  for(let i=0;i<ind.count;i+=3) { join(ind.get(i),ind.get(i+1)); join(ind.get(i),ind.get(i+2)); }
  const bounds = new Map();
  for(let i=0;i<pos.count;i++) {
    const r=root(i);
    if(!bounds.has(r)) bounds.set(r,{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
    const b=bounds.get(r);
    for(let j=0;j<3;j++) { const v=pos.get(i,j); b.min[j]=Math.min(b.min[j],v); b.max[j]=Math.max(b.max[j],v); }
  }
  const buckets = {Fixed:[], Door_Front_Left:[], Door_Front_Right:[], Hood:[], Trunk:[]};
  for(let i=0;i<ind.count;i+=3) {
    const a=ind.get(i), b=bounds.get(root(a));
    let kind=classify(b.min,b.max,node.mesh);
    if ((node.mesh === 2 || node.mesh === 3) && kind !== 'Fixed') {
      for(const v of [a,ind.get(i+1),ind.get(i+2)]) panelPoints[kind].push([0,1,2].map(j=>pos.get(v,j)));
    }
    // The racing wrap spans several panels. Move its door sections with them.
    if (node.mesh === 24 && kind === 'Fixed') {
      const tri = [a,ind.get(i+1),ind.get(i+2)];
      const [x,y,z] = [0,1,2].map(j=>tri.reduce((sum,v)=>sum+pos.get(v,j),0)/3);
      if (y >= -167.6 && y <= -161.8 && z >= -4.45 && z <= -1.15) {
        if (x < 282.55) kind = 'Door_Front_Left';
        else if (x > 288.85) kind = 'Door_Front_Right';
      }
      if (kind === 'Fixed' && y >= -161.95 && y <= -156.1 && x >= 282.6 && x <= 288.8 && z >= -4.4 && z <= -2.7) kind = 'Hood';
      if (kind === 'Fixed' && y >= -174.9 && y <= -170.3 && x >= 283.0 && x <= 288.4 && z >= -5.0 && z <= -2.6) kind = 'Trunk';
    }
    buckets[kind].push(a,ind.get(i+1),ind.get(i+2));
  }
  const movable = ['Door_Front_Left','Door_Front_Right','Hood','Trunk'];
  if (!movable.some(name => buckets[name].length)) continue;
  function meshFor(indices) {
    const p = {...primitive, indices:indexAccessor(indices)};
    return gltf.meshes.push({...mesh, primitives:[p]}) - 1;
  }
  if (buckets.Fixed.length) node.mesh = meshFor(buckets.Fixed);
  else delete node.mesh;
  for(const name of movable) {
    if(!buckets[name].length) continue;
    const part = {...node, name, mesh:meshFor(buckets[name])};
    delete part.children;
    const id = gltf.nodes.push(part) - 1;
    gltf.nodes[3].children.push(id);
    total += buckets[name].length/3;
  }
}
if(gltf.nodes.length === originalNodes) throw new Error('No articulated panels found');
gltf.buffers[0].byteLength = offset;
gltf.asset.extras.modifications = 'Selected panels and windows separated for interactive display by Aurel Motors.';
const json = Buffer.from(JSON.stringify(gltf));
const jsonPad = Buffer.alloc((4-json.length%4)%4, 0x20);
const outBin = Buffer.concat([bin,...additions]);
const binPad = Buffer.alloc((4-outBin.length%4)%4);
const header = Buffer.alloc(20);
header.writeUInt32LE(0x46546c67,0); header.writeUInt32LE(2,4);
header.writeUInt32LE(20+json.length+jsonPad.length+8+outBin.length+binPad.length,8);
header.writeUInt32LE(json.length+jsonPad.length,12); header.writeUInt32LE(0x4e4f534a,16);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(outBin.length+binPad.length,0); binHeader.writeUInt32LE(0x004e4942,4);
fs.writeFileSync(path.join(dir,'bmw-m4.articulated.glb'), Buffer.concat([header,json,jsonPad,binHeader,outBin,binPad]));
console.log('Articulated door triangles:',total,'nodes:',gltf.nodes.length-originalNodes);
