import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/addons/loaders/GLTFLoader.js';

// GLB files are read locally. Named movable parts are adapted when available.
export async function importModel(buffer) {
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  const source = gltf.scene;
  const car = new THREE.Group();
  const oriented = new THREE.Group();
  const centered = new THREE.Group();
  centered.add(source);
  oriented.add(centered);
  car.add(oriented);
  car.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(car);
  if (bounds.isEmpty()) throw new Error('В файле нет геометрии.');
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  centered.position.set(-center.x, -bounds.min.y, -center.z);
  oriented.rotation.y = size.z > size.x ? Math.PI / 2 : 0;
  oriented.scale.setScalar(5 / Math.max(size.x, size.z));
  car.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(car);

  const hinges = {};
  const capabilities = { frontLeft: false, frontRight: false, rearLeft: false, rearRight: false, hood: false, trunk: false, lights: false, color: false };
  const candidates = [];
  function geometryBounds(object) {
    const box = new THREE.Box3();
    const point = new THREE.Vector3();
    object.updateWorldMatrix(true, true);
    object.traverse((child) => {
      if (!child.isMesh) return;
      const positions = child.geometry.getAttribute('position');
      const indices = child.geometry.getIndex();
      const count = indices ? indices.count : positions.count;
      for (let i = 0; i < count; i++) {
        point.fromBufferAttribute(positions, indices ? indices.getX(i) : i).applyMatrix4(child.matrixWorld);
        box.expandByPoint(point);
      }
    });
    return box;
  }
  function partName(object) {
    const name = object.name.toLowerCase();
    if (/bonnet|hood/.test(name)) return 'hood';
    if (/trunk|boot.?lid|deck.?lid/.test(name)) return 'trunk';
    if (/door/.test(name)) {
      if (/door.*front.*left/.test(name)) return 'frontLeft';
      if (/door.*front.*right/.test(name)) return 'frontRight';
      const box = new THREE.Box3().setFromObject(object);
      if (box.isEmpty()) return null;
      const p = box.getCenter(new THREE.Vector3());
      if (Math.abs(p.z) < .35) return null;
      return (p.x > -.12 ? 'front' : 'rear') + (p.z > 0 ? 'Left' : 'Right');
    }
    return null;
  }
  function visit(object) {
    const part = partName(object);
    if (part && new THREE.Box3().setFromObject(object).isEmpty() === false) {
      candidates.push([part, object]);
      return;
    }
    for (const child of object.children) visit(child);
  }
  visit(source);
  for (const [part, object] of candidates) {
    if (!hinges[part]) {
      const box = new THREE.Box3();
      candidates.filter(([key]) => key === part).forEach(([, item]) => box.union(geometryBounds(item)));
      const c = box.getCenter(new THREE.Vector3());
      const joint = new THREE.Group();
      if (part === 'hood') joint.position.set(box.min.x + .08, box.max.y, 0);
      else if (part === 'trunk') joint.position.set(box.max.x - .05, box.max.y, 0);
      else joint.position.set(box.max.x - .04, c.y, c.z);
      car.add(joint);
      car.updateMatrixWorld(true);
      hinges[part] = joint;
    }
    object.traverse((child) => { if (child.isMesh) child.userData.part = part; });
    hinges[part].attach(object);
    capabilities[part] = true;
  }

  const paintMaterials = new Set(), frontMaterials = new Set(), rearMaterials = new Set(), wrapMaterials = new Map();
  let paintColor = '#285e91', showWrap = false;
  let largest;
  car.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const names = [object.name, ...materials.map((m) => m.name)].join(' ');
    if (!object.userData.part && /meshesengine51/i.test(names)) object.userData.component = 'engine';
    if (/caliper/i.test(names)) object.userData.component = 'brakes';
    if (/meshesm8rim/i.test(names)) object.userData.component = 'wheels';
    if (/meshesheadlight51/i.test(names)) object.userData.component = 'lights';
    if (/mesheslivery\d/i.test(names)) materials.forEach((m) => { if (m.map) wrapMaterials.set(m, null); });
    const front = /mesheslight51|meshesled111/i.test(names);
    const rear = /meshesredlight|meshestail71/i.test(names);
    if (front || rear) {
      object.userData.component = 'lights';
      const copies = materials.map((m) => m.clone());
      object.material = Array.isArray(object.material) ? copies : copies[0];
      copies.forEach((m) => {
        if (!m.emissive) return;
        m.userData.originalEmissive = m.emissive.clone();
        m.userData.originalIntensity = m.emissiveIntensity;
        (front ? frontMaterials : rearMaterials).add(m);
      });
      object.userData.part = front ? 'frontLights' : 'rearLights';
    }
    if (/car.?paint|body.?paint|paint.?body|exterior.?paint|meshesbody\d|mesheszx\d/i.test(names)) materials.forEach((m) => { if (m.color) paintMaterials.add(m); });
    const extent = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    const volume = extent.x * extent.y * extent.z;
    if (!largest || volume > largest.volume) largest = { volume, materials };
  });
  if (!paintMaterials.size && largest) {
    largest.materials.forEach((m) => { if (m.color && !m.map && !m.transparent) paintMaterials.add(m); });
  }
  capabilities.color = paintMaterials.size > 0;
  capabilities.frontLights = frontMaterials.size > 0;
  capabilities.rearLights = rearMaterials.size > 0;
  capabilities.highBeam = capabilities.frontLights;
  capabilities.hazards = capabilities.frontLights && capabilities.rearLights;
  capabilities.wrap = wrapMaterials.size > 0;
  const beams = [];
  for (const side of [-1, 1]) {
    const beam = new THREE.SpotLight(0xd8eaff, 0, 14, .20, .65, 1.5);
    beam.position.set(2.43, .82, side * .66);
    beam.target.position.set(7, .12, side * .66);
    car.add(beam, beam.target);
    beams.push(beam);
  }
  function updateWrap() {
    wrapMaterials.forEach((data, material) => {
      material.visible = showWrap;
      if (!showWrap) return;
      if (!data) {
        const original = material.map, image = original.image;
        if (!image?.width || !image?.height) return;
        const canvas = document.createElement('canvas');
        const limit = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
        const scale = Math.min(1, limit / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const source = context.getImageData(0, 0, canvas.width, canvas.height);
        const output = context.createImageData(canvas.width, canvas.height);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = original.colorSpace; texture.flipY = original.flipY;
        texture.wrapS = original.wrapS; texture.wrapT = original.wrapT;
        texture.repeat.copy(original.repeat); texture.offset.copy(original.offset);
        texture.rotation = original.rotation; texture.center.copy(original.center);
        material.userData.originalPaintMap = original;
        material.map = texture; material.color.set(0xffffff);
        material.metalness = .58; material.roughness = .26;
        material.needsUpdate = true;
        data = { context, source, output, texture };
        wrapMaterials.set(material, data);
      }
      const rgb = Number.parseInt(paintColor.slice(1), 16);
      const tint = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
      const src = data.source.data, dst = data.output.data;
      for (let i=0; i<src.length; i+=4) {
        const high = Math.max(src[i],src[i+1],src[i+2]), low = Math.min(src[i],src[i+1],src[i+2]);
        if (showWrap && high-low > 35) {
          dst[i]=src[i]; dst[i+1]=src[i+1]; dst[i+2]=src[i+2];
        } else {
          const shade = high-low > 35 ? 1 : Math.min(1, (src[i]+src[i+1]+src[i+2])/663);
          dst[i]=tint[0]*shade; dst[i+1]=tint[1]*shade; dst[i+2]=tint[2]*shade;
        }
        dst[i+3]=src[i+3];
      }
      data.context.putImageData(data.output,0,0);
      data.texture.needsUpdate = true;
    });
  }
  return {
    car, capabilities,
    anchor(part, position, normal) {
      const point = new THREE.Vector3(...position), direction = new THREE.Vector3(...normal);
      const joint = hinges[part];
      if (joint) {
        point.sub(joint.position).applyQuaternion(joint.quaternion).add(joint.position);
        direction.applyQuaternion(joint.quaternion);
      }
      car.localToWorld(point);
      return { point, direction };
    },
    setColor(color) {
      paintColor = color;
      paintMaterials.forEach((material) => {
        // The source BMW uses a white base-color texture. A solid paint must
        // replace it, otherwise the texture masks the selected color.
        if (material.map) {
          material.userData.originalPaintMap = material.map;
          material.map = null;
          material.needsUpdate = true;
        }
        material.color.set(color);
        material.metalness = .58;
        material.roughness = .26;
      });
      updateWrap();
    },
    setWrap(enabled) { showWrap = enabled; updateWrap(); },
    update(state, dt, amounts = {}, reduced = false) {
      const smoothing = reduced ? 1 : 1 - Math.exp(-dt * 7);
      for (const [part, joint] of Object.entries(hinges)) {
        const amount = state[part] ? (amounts[part] ?? 1) : 0;
        const target = amount * (part === 'hood' ? .66 : part === 'trunk' ? -.75 : part.endsWith('Left') ? .95 : -.95);
        const axis = part === 'hood' || part === 'trunk' ? 'z' : 'y';
        joint.rotation[axis] = THREE.MathUtils.lerp(joint.rotation[axis], target, smoothing);
      }
      const flash = state.hazards && Math.floor(performance.now() / 450) % 2 === 0;
      function illuminate(materials, on, color, intensity) {
        materials.forEach((material) => {
          if (flash || on) {
            material.emissive.set(flash ? 0xff9b25 : color);
            material.emissiveIntensity = flash ? 3 : intensity;
          } else {
            material.emissive.copy(material.userData.originalEmissive);
            material.emissiveIntensity = material.userData.originalIntensity;
          }
        });
      }
      illuminate(frontMaterials, state.frontLights || state.highBeam, 0xd8eaff, state.highBeam ? 4 : 1.8);
      illuminate(rearMaterials, state.rearLights || state.frontLights || state.highBeam, 0xff180a, 1.8);
      beams.forEach((beam) => { beam.intensity = THREE.MathUtils.lerp(beam.intensity, state.highBeam ? 55 : state.frontLights ? 22 : 0, smoothing); });
    },
  };
}
