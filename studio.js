import * as THREE from 'three';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { importModel } from './import-model.js';
import studioLogic from './studio-logic.cjs';
import componentData from './component-data.cjs';
const { clamp, panelDegrees, placeLabels } = studioLogic;

const $ = (selector) => document.querySelector(selector);
const host = $('#canvas-host');
const viewport = $('.viewport');
const state = { frontLeft: false, frontRight: false, hood: false, trunk: false, frontLights: false, highBeam: false, rearLights: false, hazards: false, wrap: false };
const panelAmounts = { frontLeft: 0, frontRight: 0, hood: 0, trunk: 0 };
const panelNames = { frontLeft: 'Левая дверь', frontRight: 'Правая дверь', hood: 'Капот', trunk: 'Багажник' };
const hotspotData = [
  { key: 'frontLeft', label: 'Левая дверь', pos: [.3, 1.05, .96], normal: [0, .1, 1] },
  { key: 'frontRight', label: 'Правая дверь', pos: [.3, 1.05, -.96], normal: [0, .1, -1] },
  { key: 'engine', label: 'Двигатель S58', pos: [1.55, .91, 0], normal: [0, 1, 0], requires: 'hood' },
  { key: 'steering', label: 'Руль', pos: [.78, 1.06, .46], normal: [0, 1, .6], requires: 'frontLeft' },
  { key: 'hood', label: 'Капот', pos: [1.65, 1.06, 0], normal: [0, 1, 0] },
  { key: 'trunk', label: 'Багажник', pos: [-1.95, 1.07, 0], normal: [0, 1, 0] },
  { key: 'lights', label: 'Оптика', pos: [2.4, .85, .67], normal: [1, .2, .4] },
  { key: 'brakesLeft', label: 'Тормоза', pos: [1.35, .48, .93], normal: [0, 0, 1] },
  { key: 'brakesRight', label: 'Тормоза', pos: [1.35, .48, -.93], normal: [0, 0, -1] },
  { key: 'wheels', label: 'Колёса', pos: [-1.53, .42, .94], normal: [0, 0, 1] },
  { key: 'suspension', label: 'Подвеска', pos: [1.53, .91, .94], normal: [0, .25, 1] },
  { key: 'exhaust', label: 'Выхлоп', pos: [-2.4, .45, .55], normal: [-1, 0, .4] },
];
const switches = [
  ['frontLeft', 'Передняя левая дверь'], ['frontRight', 'Передняя правая дверь'],
  ['hood', 'Капот'], ['trunk', 'Крышка багажника'], ['frontLights', 'Ближний свет'],
  ['highBeam', 'Дальний свет'], ['rearLights', 'Задние фонари'], ['hazards', 'Аварийная сигнализация'], ['wrap', 'Гоночная графика'],
];
const colors = [
  ['Сапфировый синий', '#285e91'], ['Британский зелёный', '#245b46'], ['Портимао', '#2764b0'],
  ['Брандс-Хэтч', '#ae302e'], ['Графит', '#383e48'], ['Серебристый', '#aeb8bf'], ['Белый перламутр', '#e3e3da'],
];
const parts = [
  ['Передняя дверь', '1 шт. · кузов', 185000, [0.45, .8, .91]],
  ['Капот', '1 шт. · кузов', 265000, [1.7, 1, 0]],
  ['Передняя фара', '1 шт. · оптика', 198000, [2.4, .85, .68]],
  ['Решётка радиатора', '1 компл. · экстерьер', 48000, [2.55, .7, 0]],
  ['Колёсный диск', '1 шт. · 20″', 92000, [1.53, .39, .9]],
  ['Тормозной суппорт', '1 шт. · тормоза', 145000, [1.53, .4, .98]],
  ['Крышка багажника', '1 шт. · кузов', 172000, [-1.95, 1, 0]],
];
const money = (value) => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
let model, renderer, camera, controls, scene, cameraTween, activePart = -1, sceneReady = false;
let currentColor = 0;
let studioLight = 'showroom', lightRig;
let exposure = 0, showHotspots = true, tour = null, noticeTimer, cabinView = false;
let activeComponent = null, brakeVariant = 'compound', componentTrigger = null;
const selectedParts = new Set();
const partPanels = { 0: 'frontLeft', 1: 'hood', 6: 'trunk' };
let needsRender = true, animateUntil = 0;
function invalidate() { needsRender = true; animateUntil = performance.now() + 1200; }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function notice(message) {
  $('#stage-notice').textContent = message;
  $('#stage-notice').classList.add('is-visible');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('#stage-notice').classList.remove('is-visible'), 2600);
}
function renderComponent() {
  const data = componentData[activeComponent];
  if (!data) return;
  const variant = data.variants?.[brakeVariant];
  $('#component-category').textContent = data.category;
  $('#component-title').textContent = variant ? variant.name : data.name;
  $('#component-description').textContent = data.description;
  $('#component-source').href = data.source;
  $('#component-note').textContent = data.variants
    ? 'Данные серийной модели 2021 года. Варианты меняют справочные данные.'
    : 'Данные серийной модели 2021 года. Метки расположены приблизительно.';
  const variants = $('#component-variants');
  variants.hidden = !data.variants;
  variants.innerHTML = data.variants ? Object.entries(data.variants).map(([key, item]) =>
    `<button type="button" data-variant="${key}" aria-pressed="${key === brakeVariant}">${item.name}</button>`).join('') : '';
  $('#component-specs').innerHTML = (variant?.specs || data.specs).map(([label, value]) =>
    `<div><span>${label}</span><strong>${value}</strong></div>`).join('');
  const action = $('#component-action');
  action.hidden = activeComponent !== 'lights';
  if (!action.hidden) action.textContent = state.frontLights ? 'Выключить фары' : 'Включить фары';
  document.querySelectorAll('#component-shortcuts [data-component]').forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset.component === activeComponent)));
}
function closeComponent(restoreFocus = false) {
  if (!activeComponent) return;
  activeComponent = null;
  $('#component-card').hidden = true;
  document.querySelectorAll('#component-shortcuts [data-component]').forEach(button => button.setAttribute('aria-pressed', 'false'));
  if (restoreFocus && componentTrigger?.isConnected && !componentTrigger.hidden) componentTrigger.focus({ preventScroll: true });
  componentTrigger = null;
}
function inspectComponent(key, side = 1, trigger = null, hitPoint = null) {
  if (!componentData[key] || !camera || !controls || !model) return;
  activeComponent = key;
  componentTrigger = trigger;
  if (key === 'engine') setPart('hood', true);
  if (key === 'steering') setPart('frontLeft', true);
  renderComponent();
  $('#component-card').hidden = false;
  $('#component-close').focus({ preventScroll: true });
  const views = {
    engine: [[1.55, .95, 0], [2.4, 2.4, 3.2]],
    brakes: [[1.45, .45, side * .9], [2.1, 1.05, side * 3]],
    wheels: [[-1.53, .42, side * .9], [-1.8, 1.2, side * 3.3]],
    suspension: [[1.5, .7, side * .85], [2.2, 1.4, side * 3.3]],
    transmission: [[.35, .5, 0], [1.7, 1.5, side * 4]],
    exhaust: [[-2.2, .5, side * .45], [-3.1, 1.4, side * 3]],
    steering: [[.78, 1.06, .46], [-2, 1.6, 3]],
    lights: [[2.3, .85, side * .6], [3, 1.3, side * 3.4]],
  };
  const [position, distance] = views[key];
  const target = new THREE.Vector3(...position), offset = new THREE.Vector3(...distance);
  if (innerWidth <= 850) offset.multiplyScalar(1.3);
  if (hitPoint && (key === 'wheels' || key === 'brakes')) target.x = hitPoint.x;
  moveCamera(target.clone().add(offset), target);
}
$('#component-action').addEventListener('click', () => {
  if (activeComponent !== 'lights') return;
  const enabled = !state.frontLights;
  setPart('frontLights', enabled); setPart('rearLights', enabled);
  renderComponent();
});
$('#component-close').addEventListener('click', () => closeComponent(true));
$('#component-shortcuts').addEventListener('click', event => {
  const button = event.target.closest('[data-component]');
  if (button) inspectComponent(button.dataset.component, 1, button);
});
$('#component-variants').addEventListener('click', event => {
  const button = event.target.closest('[data-variant]');
  if (!button || !componentData.brakes.variants[button.dataset.variant]) return;
  brakeVariant = button.dataset.variant;
  renderComponent();
  $('#component-variants [data-variant="' + brakeVariant + '"]')?.focus({ preventScroll: true });
});
function syncPanelSliders() {
  Object.keys(panelAmounts).forEach(key => {
    const slider = $('#angle-' + key), output = $('#degrees-' + key);
    if (!slider) return;
    slider.value = Math.round(panelAmounts[key] * 100);
    output.textContent = panelDegrees(key, panelAmounts[key]) + '°';
  });
}
$('#panel-sliders').innerHTML = Object.keys(panelAmounts).map(key =>
  `<label class="angle-row" for="angle-${key}"><span>${panelNames[key]}</span><output id="degrees-${key}">0°</output></label>
  <input class="studio-range" type="range" min="0" max="100" step="1" value="0" id="angle-${key}" data-angle="${key}">`).join('');
$('#panel-sliders').addEventListener('input', event => {
  const key = event.target.dataset.angle;
  if (!(key in panelAmounts)) return;
  panelAmounts[key] = Number(event.target.value) / 100;
  state[key] = panelAmounts[key] > 0;
  syncPanelSliders(); renderSwitches(); invalidate();
});

function renderSwitches() {
  const focusedPart = document.activeElement?.dataset?.part;
  const groups = [
    ['Панели кузова', ['frontLeft','frontRight','hood','trunk']],
    ['Освещение', ['frontLights','highBeam','rearLights','hazards']],
    ['Оформление', ['wrap']],
  ];
  $('#switch-list').innerHTML = groups.map(([title, keys]) => {
    const buttons = switches.filter(([key]) => keys.includes(key) && model?.capabilities[key]).map(([key, label]) =>
      `<button class="switch-row" type="button" data-part="${key}" aria-pressed="${state[key]}"><span>${label}</span><span class="switch-track" aria-hidden="true"></span></button>`).join('');
    return buttons ? `<div class="switch-group"><p>${title}</p>${buttons}</div>` : '';
  }).join('');
  if (focusedPart) $('#switch-list [data-part="' + focusedPart + '"]')?.focus({ preventScroll: true });
  const open = ['frontLeft','frontRight','hood','trunk'].filter(key => state[key]);
  const lights = state.hazards || state.frontLights || state.highBeam || state.rearLights;
  $('#stage-state').textContent = open.length ? `Открыто панелей · ${open.length}` : lights ? 'Освещение включено' : 'Осмотр 360°';
}
function setPart(key, value = !state[key]) {
  if (!(key in state) || (model?.capabilities && !model.capabilities[key])) return;
  state[key] = value;
  if (!value && ((key === 'hood' && activeComponent === 'engine') || (key === 'frontLeft' && activeComponent === 'steering'))) closeComponent();
  if (key in panelAmounts) { panelAmounts[key] = value ? 1 : 0; syncPanelSliders(); }
  if (key === 'wrap') model?.setWrap(value);
  if (key === 'highBeam' && value) state.frontLights = true;
  if (key === 'frontLights' && !value) state.highBeam = false;
  if ((key === 'frontLights' || key === 'highBeam') && value) state.rearLights = true;
  renderSwitches();
  invalidate();
  if (value) {
    const focus = {
      frontLeft: [5.1, 2.3, 7.6], frontRight: [5.1, 2.3, -7.6],
      hood: [5.4, 4.1, 5.8], trunk: [-5.4, 3.8, 5.8],
    }[key];
    if (focus && camera && controls) {
      document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed','false'));
      moveCamera(new THREE.Vector3(...focus).multiplyScalar(cameraFit()), new THREE.Vector3(0,.8,0));
    }
  }
}
function selectColor(index) {
  if (model?.capabilities && !model.capabilities.color) return;
  currentColor = index;
  $('#color-name').textContent = colors[index][0];
  $('#swatches').innerHTML = colors.map(([name, color], i) => `<button type="button" class="swatch" style="--swatch:${color}" data-color="${i}" aria-label="${name}" title="${name}" aria-pressed="${i === index}"></button>`).join('');
  model?.setColor(colors[index][1]);
  invalidate();
}
function selectTab(name) {
  document.querySelectorAll('[data-tab]').forEach((tab) => {
    const active = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    $('#' + tab.dataset.tab + '-panel').hidden = !active;
  });
}
function renderParts() {
  $('#parts-list').innerHTML = parts.map(([name, description, amount], index) => `<button type="button" class="part-row ${index === activePart ? 'is-active' : ''}" data-index="${index}" aria-pressed="${index === activePart}"><span>${name}<small>${description}${selectedParts.has(index) ? ' · В подборе' : ''}</small></span><strong>${money(amount)}</strong></button>`).join('');
  const toggle = $('#toggle-part');
  toggle.disabled = activePart < 0;
  toggle.textContent = activePart < 0 ? 'Выберите деталь' : selectedParts.has(activePart) ? 'Убрать из подбора' : 'Добавить в подбор';
  $('#parts-selected').innerHTML = [...selectedParts].map(index => `<div><span>${parts[index][0]}</span><strong>${money(parts[index][2])}</strong></div>`).join('');
  $('#parts-total').textContent = money([...selectedParts].reduce((sum, index) => sum + parts[index][2], 0));
  $('#clear-parts').disabled = selectedParts.size === 0;
}
const lightSettings = {
  showroom: { key: 0xffe6c4, keyPower: 3, rim: 0x89caff, rimPower: 2.5, ambient: 1.3, exposure: 1.18 },
  sunset: { key: 0xffaa62, keyPower: 3.5, rim: 0xffcf99, rimPower: 2, ambient: 1.1, exposure: 1.15 },
  night: { key: 0xb9d4ff, keyPower: 1.5, rim: 0x557dff, rimPower: 3.8, ambient: .55, exposure: 1.3 },
};
function setStudioLight(mode) {
  if (!lightSettings[mode]) return;
  studioLight = mode;
  viewport.dataset.light = mode;
  document.querySelectorAll('#studio-lighting [data-light]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.light === mode)));
  if (lightRig) {
    const settings = lightSettings[mode];
    lightRig.key.color.setHex(settings.key); lightRig.key.intensity = settings.keyPower;
    lightRig.rim.color.setHex(settings.rim); lightRig.rim.intensity = settings.rimPower;
    lightRig.ambient.intensity = settings.ambient;
    renderer.toneMappingExposure = settings.exposure * Math.pow(2, exposure);
    invalidate();
  }
}
function setExposure(value) {
  exposure = clamp(Number(value) || 0, -1, 1);
  $('#exposure').value = exposure;
  $('#exposure-value').textContent = (exposure > 0 ? '+' : '') + exposure.toFixed(1) + ' EV';
  if (renderer) renderer.toneMappingExposure = lightSettings[studioLight].exposure * Math.pow(2, exposure);
  invalidate();
}
$('#exposure').addEventListener('input', event => setExposure(event.target.value));
function applyScene(values = {}) {
  Object.keys(state).forEach(key => { state[key] = values[key] === true; });
  Object.keys(panelAmounts).forEach(key => { panelAmounts[key] = state[key] ? clamp(values.amounts?.[key] ?? 1, 0, 1) : 0; });
  syncPanelSliders();
  if ((!state.hood && activeComponent === 'engine') || (!state.frontLeft && activeComponent === 'steering')) closeComponent();
  if (state.highBeam) state.frontLights = true;
  model?.setWrap(state.wrap);
  renderSwitches();
  invalidate();
}
function readConfig() {
  try {
    const value = JSON.parse(localStorage.getItem('aurel-m4-config') || 'null');
    return value && Number.isInteger(value.color) && colors[value.color] && lightSettings[value.light] && value.state ? value : null;
  } catch { return null; }
}
$('#studio-presets').addEventListener('click', event => {
  const button = event.target.closest('[data-preset]');
  if (!button) return;
  const scenes = { exterior: {}, body: { frontLeft: true, frontRight: true, hood: true, trunk: true }, lights: { frontLights: true, rearLights: true, highBeam: true } };
  if (!(button.dataset.preset in scenes)) return;
  applyScene(scenes[button.dataset.preset]);
  if (button.dataset.preset === 'body') setView('side'); else setView('front');
});
$('#studio-lighting').addEventListener('click', event => {
  const button = event.target.closest('[data-light]');
  if (button) setStudioLight(button.dataset.light);
});
$('#save-config').addEventListener('click', () => {
  try {
    localStorage.setItem('aurel-m4-config', JSON.stringify({ color: currentColor, light: studioLight, exposure, state: { ...state, amounts: panelAmounts } }));
    $('#load-config').disabled = false;
    $('#config-status').textContent = 'Конфигурация сохранена в этом браузере.';
  } catch { $('#config-status').textContent = 'Браузер не разрешил сохранить конфигурацию.'; }
});
$('#load-config').disabled = !readConfig();
$('#load-config').addEventListener('click', () => {
  const config = readConfig();
  if (!config) { $('#config-status').textContent = 'Сохранённая конфигурация недоступна.'; return; }
  selectColor(config.color); setStudioLight(config.light); setExposure(config.exposure || 0); applyScene(config.state); resetCamera();
  $('#config-status').textContent = 'Конфигурация восстановлена.';
});
$('#toggle-part').addEventListener('click', () => {
  if (activePart < 0) return;
  if (selectedParts.has(activePart)) selectedParts.delete(activePart); else selectedParts.add(activePart);
  renderParts();
});
$('#clear-parts').addEventListener('click', () => { selectedParts.clear(); renderParts(); });
function installModel(next) {
  if (model) {
    scene.remove(model.car);
    disposeModel(model.car);
  }
  model = next;
  scene.add(model.car);
  Object.keys(state).forEach((key) => { state[key] = false; });
  renderSwitches();
  $('#swatches').querySelectorAll('button').forEach((button) => { button.disabled = !!model.capabilities && !model.capabilities.color; });
  if (!model.capabilities || model.capabilities.color) selectColor(currentColor);
  else $('#color-name').textContent = 'Цвет задан материалами файла';
  resetCamera();
}
const lowDetail = matchMedia('(pointer: coarse)').matches || innerWidth <= 850 ||
  new URLSearchParams(location.search).get('quality') === 'low';
async function getShowroomBinary(localFile) {
  if (localFile instanceof File) return localFile.arrayBuffer();
  if (location.protocol === 'file:') {
    throw new Error('Для загрузки модели запустите локальный сервер или выберите GLB.');
  }
  const files = lowDetail
    ? ['./assets/bmw-m4.mobile.glb?v=3', './assets/bmw-m4.optimized.glb']
    : ['./assets/bmw-m4.optimized.glb'];
  let lastError;
  for (const file of files) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000);
    try {
      const response = await fetch(file, { signal: controller.signal });
      if (!response.ok) throw new Error('Model unavailable: ' + response.status);
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength < 20 || new DataView(buffer).getUint32(0, true) !== 0x46546c67) {
        throw new Error('Invalid GLB response');
      }
      return buffer;
    } catch (error) {
      lastError = error;
      if (error.name === 'AbortError' || error instanceof TypeError) throw error;
    } finally { clearTimeout(timeout); }
  }
  throw lastError || new Error('Model unavailable');
}
let loadingModel = false;
async function loadShowroomModel(localFile) {
  if (loadingModel) return;
  loadingModel = true;
  document.title = 'BMW M4 Competition · 3D-студия Aurel Motors';
  const status = $('#import-status');
  status.textContent = 'Загрузка BMW M4…';
  viewport.classList.add('is-loading');
  viewport.classList.remove('is-error');
  viewport.classList.remove('is-ready');
  viewport.setAttribute('aria-busy', 'true');
  $('#webgl-message').hidden = true;
  try {
    const next = await importModel(await getShowroomBinary(localFile));
    if (renderer.getContext().isContextLost()) throw new Error('Graphics context lost');
    installModel(next);
    viewport.classList.remove('is-loading');
    viewport.classList.add('is-ready');
    status.textContent = '3D-модель готова к осмотру';
  } catch (error) {
    status.textContent = 'Не удалось загрузить BMW M4. Обновите страницу.';
    viewport.classList.remove('is-loading');
    viewport.classList.add('is-error');
    $('#webgl-error').textContent = location.protocol === 'file:'
      ? 'Откройте студию через локальный сервер или выберите файл bmw-m4.optimized.glb.'
      : 'Не удалось загрузить 3D-модель.';
    $('#local-model-label').hidden = location.protocol !== 'file:';
    $('#webgl-message').hidden = false;
    console.warn('Не удалось загрузить модель из проекта', error);
  } finally {
    loadingModel = false;
    viewport.setAttribute('aria-busy', 'false');
  }
}
$('#retry-model').addEventListener('click', () => {
  if (!sceneReady || !renderer || renderer.getContext().isContextLost()) { location.reload(); return; }
  loadShowroomModel();
});
$('#local-model').addEventListener('change', event => {
  const file = event.target.files[0];
  if (file) loadShowroomModel(file);
  event.target.value = '';
});
function moveCamera(position, target, { interior = false } = {}) {
  if (!camera || !controls) return;
  stopTour();
  invalidate();
  controls.autoRotate = false;
  $('#rotate').setAttribute('aria-pressed', 'false');
  const wasInterior = cabinView;
  cabinView = interior;
  viewport.classList.toggle('is-cabin', interior);
  // Allow the transition to pass smoothly through the cabin.
  controls.minDistance = .12;
  if (reducedMotion) {
    camera.position.copy(position);
    controls.target.copy(target);
    camera.fov = interior ? 57 : 34;
    camera.updateProjectionMatrix();
    controls.minDistance = interior ? .12 : 3.2;
    controls.update();
    return;
  }
  const from = camera.position.clone(), targetFrom = controls.target.clone();
  const sphericalFrom = new THREE.Spherical().setFromVector3(from.clone().sub(targetFrom));
  const sphericalTo = new THREE.Spherical().setFromVector3(position.clone().sub(target));
  let turn = sphericalTo.theta - sphericalFrom.theta;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  cameraTween = { from, to: position.clone(), targetFrom, targetTo: target.clone(), start: performance.now(), interior,
    fovFrom: camera.fov, fovTo: interior ? 57 : 34,
    orbit: !interior && !wasInterior && sphericalFrom.radius > 3 && sphericalTo.radius > 3,
    sphericalFrom, sphericalTo, turn };
}
function setView(name) {
  const views = { front: [5.8, 2.65, 6.6], side: [0, 1.65, 9.2], rear: [-5.8, 2.65, 6.6], top: [.01, 10.3, .01], cabin: [-.6, 1.15, .42] };
  if (!camera || !views[name]) return;
  closeComponent();
  const factor = cameraFit();
  if (name === 'cabin') moveCamera(new THREE.Vector3(...views.cabin), new THREE.Vector3(1.35, 1.02, .15), { interior: true });
  else moveCamera(new THREE.Vector3(...views[name]).multiplyScalar(factor), new THREE.Vector3(0, .8, 0));
  document.querySelectorAll('[data-view]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === name)));
}
function cameraFit() {
  const aspect = camera?.aspect || 1;
  if (innerWidth <= 850) return aspect < .9 ? 1.28 : aspect < 1.25 ? 1.16 : 1.02;
  return aspect < 1.1 ? 1.2 : .95;
}
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
function zoomCamera(factor) {
  if (!camera || !controls) return;
  const offset = camera.position.clone().sub(controls.target);
  const distance = THREE.MathUtils.clamp(offset.length() * factor, cabinView ? .12 : 3.2, controls.maxDistance);
  moveCamera(controls.target.clone().add(offset.setLength(distance)), controls.target.clone(), { interior: cabinView });
}
function stopTour() {
  if (!tour) return;
  tour = null;
  if (controls) controls.minDistance = cabinView ? .12 : 3.2;
  $('#tour').setAttribute('aria-pressed', 'false');
  viewport.classList.remove('is-touring');
  viewport.style.setProperty('--tour-progress', '0');
}
$('#tour').addEventListener('click', () => {
  if (!camera || !controls || !model) return;
  if (tour) { stopTour(); notice('Обзор остановлен'); return; }
  closeComponent();
  cameraTween = null; cabinView = false;
  viewport.classList.remove('is-cabin');
  camera.fov = 34; camera.updateProjectionMatrix();
  controls.autoRotate = false; controls.minDistance = .12;
  $('#rotate').setAttribute('aria-pressed', 'false');
  const offset = camera.position.clone().sub(controls.target);
  tour = { start: performance.now(), angle: Math.atan2(offset.x, offset.z) };
  controls.target.set(0, .8, 0);
  $('#tour').setAttribute('aria-pressed', 'true');
  viewport.classList.add('is-touring');
  document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', 'false'));
  invalidate();
});
const hotspotButtons = new Map();
$('#hotspots').innerHTML = hotspotData.map(({ key, label }) =>
  `<button type="button" class="hotspot" data-hotspot="${key}" aria-label="${label}" title="${label}" hidden><span class="hotspot-dot"></span><span class="hotspot-label">${label}</span></button>`
).join('');
document.querySelectorAll('[data-hotspot]').forEach(button => hotspotButtons.set(button.dataset.hotspot, button));
function updateHotspots() {
  const width = host.clientWidth, height = host.clientHeight, compact = innerWidth <= 850;
  const candidates = [];
  if (model && camera && showHotspots && !cabinView && !tour && !toolsOpen) {
    camera.updateMatrixWorld();
    for (const item of hotspotData) {
      if (item.requires && !state[item.requires]) continue;
      const { point, direction } = model.anchor(item.key, item.pos, item.normal);
      if (direction.dot(camera.position.clone().sub(point).normalize()) < .12) continue;
      const projected = point.clone().project(camera);
      if (projected.z < -1 || projected.z > 1) continue;
      candidates.push({ key: item.key, label: item.label, x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2 });
    }
  }
  const placed = placeLabels(candidates, width, height, compact);
  const visible = new Set(placed.map(item => item.key));
  hotspotButtons.forEach((button, key) => { button.hidden = !visible.has(key); });
  placed.forEach(({ key, x, y, side }) => {
    const button = hotspotButtons.get(key);
    button.style.left = x + 'px'; button.style.top = y + 'px';
    button.dataset.side = side;
    button.classList.toggle('is-active', !!state[key]);
  });
}
$('#hotspots').addEventListener('click', event => {
  const button = event.target.closest('[data-hotspot]');
  if (!button) return;
  const key = button.dataset.hotspot;
  if (componentData[key]) inspectComponent(key, 1, button);
  else if (key.startsWith('brakes')) inspectComponent('brakes', key === 'brakesLeft' ? 1 : -1, button);
  else setPart(key);
});
$('#toggle-hotspots').addEventListener('click', () => {
  showHotspots = !showHotspots;
  $('#toggle-hotspots').setAttribute('aria-pressed', String(showHotspots));
  invalidate();
});
let touchRotate = false, toolsOpen = false;
function setTouchMode(enabled) {
  touchRotate = enabled;
  viewport.classList.toggle('touch-rotate', enabled);
  const button = $('#touch-mode');
  button.textContent = enabled ? 'Прокрутка' : 'Вращать';
  button.setAttribute('aria-pressed', String(enabled));
  button.title = enabled ? 'Вернуть прокрутку страницы' : 'Свободное вращение двумя пальцами';
}
function setToolsOpen(enabled) {
  toolsOpen = enabled;
  viewport.classList.toggle('is-tools-open', enabled);
  $('#more-tools').setAttribute('aria-expanded', String(enabled));
  $('#more-tools').textContent = enabled ? 'Свернуть' : 'Ещё';
  invalidate();
}
$('#touch-mode').addEventListener('click', () => setTouchMode(!touchRotate));
$('#more-tools').addEventListener('click', () => setToolsOpen(!toolsOpen));
window.addEventListener('resize', () => {
  if (innerWidth > 850 && !matchMedia('(pointer: coarse)').matches && touchRotate) setTouchMode(false);
  if (innerWidth > 850 && toolsOpen) setToolsOpen(false);
});
$('#snapshot').addEventListener('click', () => {
  if (!renderer || !scene || !camera || !model) return;
  const oldSize = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio();
  const scale = Math.min(2, 2560 / oldSize.x, 1600 / oldSize.y);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(oldSize.x * scale); canvas.height = Math.round(oldSize.y * scale);
  const context = canvas.getContext('2d');
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(canvas.width, canvas.height, false);
    renderer.render(scene, camera);
    const gradient = context.createRadialGradient(canvas.width * .53, canvas.height * .35, 0, canvas.width * .53, canvas.height * .35, canvas.width * .8);
    gradient.addColorStop(0, studioLight === 'sunset' ? '#705342' : studioLight === 'night' ? '#263b61' : '#334755');
    gradient.addColorStop(1, '#0c1117');
    context.fillStyle = gradient; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(renderer.domElement, 0, 0);
    context.fillStyle = '#d3b581'; context.font = '700 ' + Math.round(canvas.width * .016) + 'px sans-serif';
    context.fillText('AUREL MOTORS  /  BMW M4 G82', canvas.width * .035, canvas.height * .94);
    canvas.toBlob(blob => {
      if (!blob) { notice('Не удалось сохранить кадр'); return; }
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'aurel-bmw-m4.png'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notice('Кадр подготовлен');
    }, 'image/png');
  } catch { notice('Не удалось сохранить кадр'); }
  finally {
    renderer.setPixelRatio(ratio); renderer.setSize(oldSize.x, oldSize.y, false); invalidate();
  }
});
$('#zoom-in').addEventListener('click', () => zoomCamera(.8));
$('#zoom-out').addEventListener('click', () => zoomCamera(1.25));
function resetCamera() {
  if (!camera) return;
  setView('front');
}
$('#switch-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-part]');
  if (button) setPart(button.dataset.part);
});
$('#close-all').addEventListener('click', () => {
  applyScene();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (activeComponent) { closeComponent(true); return; }
    applyScene();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || /input|select|textarea|button/i.test(event.target.tagName)) return;
  if (['1','2','3'].includes(event.key)) setView({1:'front',2:'side',3:'rear'}[event.key]);
});
function disposeModel(car) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  car.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material));
  });
  materials.forEach((material) => {
    Object.values(material).forEach((value) => { if (value?.isTexture) textures.add(value); });
    if (material.userData.originalPaintMap) textures.add(material.userData.originalPaintMap);
    material.dispose();
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
}
$('#swatches').addEventListener('click', (event) => {
  const button = event.target.closest('[data-color]');
  if (button) selectColor(Number(button.dataset.color));
});
document.querySelectorAll('[data-tab]').forEach((tab, index, tabs) => {
  tab.addEventListener('click', () => selectTab(tab.dataset.tab));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    selectTab(next.dataset.tab);
    next.focus();
  });
});
function inspectPart(index) {
  if (!parts[index]) return;
  activePart = index;
  renderParts();
  const panel = partPanels[activePart];
  if (panel) { setPart(panel, true); return; }
  const target = new THREE.Vector3(...parts[activePart][3]);
  const side = target.x < -1 ? -1 : 1;
  moveCamera(target.clone().add(new THREE.Vector3(side * 2.3, 1.1, 2.6)), target);
}
$('#parts-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-index]');
  if (!button) return;
  inspectPart(Number(button.dataset.index));
  $('#parts-list [data-index="' + activePart + '"]')?.focus({ preventScroll: true });
});
$('#reset-camera').addEventListener('click', resetCamera);
$('#rotate').addEventListener('click', () => {
  if (!controls) return;
  stopTour();
  cameraTween = null;
  controls.autoRotate = !controls.autoRotate;
  $('#rotate').setAttribute('aria-pressed', String(controls.autoRotate));
});
$('#fullscreen').addEventListener('click', async () => {
  if (viewport.classList.contains('expanded-stage')) {
    viewport.classList.remove('expanded-stage');
    $('#fullscreen').setAttribute('aria-label', 'На весь экран');
    return;
  }
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (viewport.requestFullscreen) await viewport.requestFullscreen();
    else throw new Error('Fullscreen unavailable');
  } catch {
    viewport.classList.add('expanded-stage');
    $('#fullscreen').setAttribute('aria-label', 'Выйти из полноэкранного режима');
  }
});
document.addEventListener('fullscreenchange', () => {
  $('#fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Выйти из полноэкранного режима' : 'На весь экран');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && viewport.classList.contains('expanded-stage')) {
    viewport.classList.remove('expanded-stage');
    $('#fullscreen').setAttribute('aria-label', 'На весь экран');
  }
});
renderSwitches();
selectColor(currentColor);
renderParts();
selectTab('controls');

function makeStage() {
  const stage = new THREE.Group();
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.42, 3.48, .13, 112), new THREE.MeshStandardMaterial({ color: 0x19232b, metalness: .18, roughness: .72 }));
  platform.position.y = -.076;
  platform.receiveShadow = true;
  stage.add(platform);
  if (matchMedia('(pointer: coarse)').matches || innerWidth < 700) {
    // A soft contact shadow avoids a second geometry pass on mobile GPUs.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(0,0,0,.72)');
    gradient.addColorStop(.55, 'rgba(0,0,0,.42)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 2.8),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .002;
    stage.add(shadow);
  }
  for (const [radius, color, opacity] of [[3.32, 0x74afc1, .6], [3.39, 0xc3aa78, .65], [2.95, 0x718592, .24], [2.55, 0x718592, .16]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .008, 6, 144), new THREE.MeshBasicMaterial({ color, transparent: true, opacity }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -.005;
    stage.add(ring);
  }
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x738a99, transparent: true, opacity: .48 }), 80);
  const transform = new THREE.Object3D();
  for (let i = 0; i < 80; i++) {
    const angle = i * Math.PI * 2 / 80;
    transform.position.set(Math.cos(angle)*3.19, -.003, Math.sin(angle)*3.19);
    transform.rotation.y = -angle;
    transform.scale.set(i % 5 === 0 ? .045 : .022, .004, .008);
    transform.updateMatrix();
    ticks.setMatrixAt(i, transform.matrix);
  }
  stage.add(ticks);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .3 }));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.145;
  ground.receiveShadow = true;
  scene.add(ground, stage);
}
function initScene() {
  const mobile = lowDetail;
  renderer = new THREE.WebGLRenderer({ antialias: !mobile, alpha: true, powerPreference: mobile ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1 : 1.75));
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  host.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    viewport.classList.add('is-error');
    viewport.classList.remove('is-ready', 'is-loading');
    $('#webgl-error').textContent = 'Графика была остановлена устройством. Повторите загрузку модели.';
    $('#retry-model').hidden = false;
    $('#webgl-message').hidden = false;
    $('#import-status').textContent = 'Графика остановлена';
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    viewport.classList.remove('is-error');
    if (model) {
      viewport.classList.add('is-ready');
      $('#webgl-message').hidden = true;
      $('#import-status').textContent = '3D-модель готова к осмотру';
    }
    invalidate();
  });
  renderer.domElement.setAttribute('aria-label', '3D-модель автомобиля. Используйте мышь или сенсор для вращения.');
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
  let pmrem, room;
  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, .04, .1, 100, { size: mobile ? 64 : 256 });
    scene.environment = environment.texture;
    scene.environmentIntensity = .85;
  } catch (error) {
    console.warn('Студийное окружение недоступно, используется обычный свет', error);
  } finally {
    room?.dispose();
    pmrem?.dispose();
  }
  const ambient = new THREE.HemisphereLight(0xd8eaff, 0x65727c, 1.3);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffe6c4, 3);
  key.position.set(3, 7, 4);
  key.castShadow = !mobile;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 25 });
  key.shadow.bias = -.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x89caff, 2.5);
  rim.position.set(-4, 4, -5);
  scene.add(rim);
  lightRig = { ambient, key, rim };
  makeStage();
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !reducedMotion;
  if (mobile) controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  controls.dampingFactor = .075;
  controls.minDistance = 3.2;
  controls.maxDistance = 15;
  controls.maxPolarAngle = Math.PI/2 - .025;
  controls.autoRotateSpeed = .8;
  controls.target.set(0,.8,0);
  controls.addEventListener('start', () => {
    cameraTween = null;
    camera.fov = cabinView ? 57 : 34; camera.updateProjectionMatrix();
    stopTour();
    controls.minDistance = cabinView ? .12 : 3.2;
    controls.autoRotate = false;
    $('#rotate').setAttribute('aria-pressed', 'false');
    invalidate();
    document.querySelectorAll('[data-view]').forEach((button) => button.setAttribute('aria-pressed', 'false'));
  });
  controls.addEventListener('change', () => { needsRender = true; });
  let lastFit = 0;
  function resize() {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const fit = cameraFit();
    if (lastFit && controls && !cabinView && !tour && !cameraTween) {
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(fit / lastFit);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    }
    lastFit = fit;
    renderer.setSize(width, height);
    needsRender = true;
  }
  resize();
  camera.position.set(5.8, 2.65, 6.6).multiplyScalar(cameraFit());
  controls.update();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
  else window.addEventListener('resize', resize);
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  // Let the page scroll normally until touch rotation is explicitly enabled.
  // OrbitControls must not capture those pointers.
  let down = null;
  const pointers = new Set();
  host.addEventListener('pointerdown', (event) => {
    pointers.add(event.pointerId);
    if (pointers.size === 1) down = { id: event.pointerId, x: event.clientX, y: event.clientY };
    else down = null;
    if (event.pointerType === 'touch' && !touchRotate) event.stopPropagation();
  }, true);
  host.addEventListener('pointermove', (event) => {
    if (down?.id === event.pointerId && Math.hypot(event.clientX-down.x, event.clientY-down.y) > (event.pointerType === 'touch' ? 12 : 5)) down = null;
  }, true);
  function finishPointer(event, cancelled = false) {
    pointers.delete(event.pointerId);
    if (cancelled || down?.id !== event.pointerId) { down = null; return; }
    const tap = down;
    down = null;
    if (Math.hypot(event.clientX-tap.x, event.clientY-tap.y) > (event.pointerType === 'touch' ? 12 : 5)) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1, -(event.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointer, camera);
    if (!model) return;
    const hit = raycaster.intersectObject(model.car, true).find((item) => item.object.isMesh);
    if (hit?.object.userData.component) inspectComponent(hit.object.userData.component, hit.point.z >= 0 ? 1 : -1, null, hit.point);
    else if (hit && hit.object.userData.part in state) setPart(hit.object.userData.part);
  }
  host.addEventListener('pointerup', event => finishPointer(event), true);
  host.addEventListener('pointercancel', event => finishPointer(event, true), true);
  let last = performance.now();
  function frame(now) {
    if (mobile && now - last < 32) { requestAnimationFrame(frame); return; }
    const dt = Math.min(.05, (now-last)/1000);
    last = now;
    if (cameraTween) {
      const t = Math.min(1, (now-cameraTween.start)/650), ease = 1-(1-t)**3;
      camera.fov = THREE.MathUtils.lerp(cameraTween.fovFrom, cameraTween.fovTo, ease);
      camera.updateProjectionMatrix();
      controls.target.lerpVectors(cameraTween.targetFrom, cameraTween.targetTo, ease);
      if (cameraTween.orbit) {
        const a = cameraTween.sphericalFrom, b = cameraTween.sphericalTo;
        const spherical = new THREE.Spherical(
          THREE.MathUtils.lerp(a.radius, b.radius, ease),
          THREE.MathUtils.lerp(a.phi, b.phi, ease),
          a.theta + cameraTween.turn * ease
        );
        camera.position.setFromSpherical(spherical).add(controls.target);
      } else camera.position.lerpVectors(cameraTween.from, cameraTween.to, ease);
      if (t === 1) { controls.minDistance = cameraTween.interior ? .12 : 3.2; cameraTween = null; }
    }
    if (tour) {
      const progress = Math.min(1, (now - tour.start) / 18000);
      const angle = tour.angle + progress * Math.PI * 2;
      const radius = 8.6 * cameraFit();
      controls.target.set(0, .8, 0);
      camera.position.set(Math.sin(angle) * radius, 2.35 + Math.sin(progress * Math.PI * 2) * .45, Math.cos(angle) * radius);
      viewport.style.setProperty('--tour-progress', String(progress));
      if (progress === 1) { stopTour(); controls.minDistance = 3.2; notice('Обзор завершён'); }
    }
    controls.update();
    if (!document.hidden && (needsRender || now < animateUntil || state.hazards || controls.autoRotate || cameraTween || tour)) {
      model?.update(state, dt, panelAmounts, reducedMotion);
      renderer.render(scene, camera);
      updateHotspots();
      needsRender = false;
    }
    requestAnimationFrame(frame);
  }
  sceneReady = true;
  requestAnimationFrame(frame);
}
try { initScene(); loadShowroomModel(); }
catch (error) {
  const message = $('#webgl-message');
  message.hidden = false;
  $('#webgl-error').textContent = '3D-графика недоступна в этом браузере. Попробуйте современный браузер с аппаратным ускорением.';
  $('#retry-model').hidden = false;
  viewport.classList.remove('is-loading');
  viewport.classList.add('is-error');
  viewport.setAttribute('aria-busy', 'false');
  console.error(error);
}
