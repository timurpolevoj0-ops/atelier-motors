const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'cars.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function createPage() {
  const elements = new Map();
  const storage = new Map();
  function element(key) {
    if (elements.has(key)) return elements.get(key);
    const listeners = {};
    const classes = new Set();
    const item = {
      dataset: {}, attributes: {}, style: {}, innerHTML: '', textContent: '', hidden: false, open: false,
      classList: {
        add: (value) => classes.add(value),
        remove: (value) => classes.delete(value),
        contains: (value) => classes.has(value),
        toggle: (value, force) => force ? classes.add(value) : classes.delete(value),
      },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; },
      addEventListener(name, callback) { (listeners[name] ||= []).push(callback); },
      fire(name, event = {}) { (listeners[name] || []).forEach((callback) => callback(event)); },
      querySelector: (selector) => element(key + ' ' + selector),
      querySelectorAll: () => [],
      showModal() { this.open = true; },
      close() { this.open = false; this.fire('close'); },
      getBoundingClientRect: () => ({ top: 0, bottom: 100, left: 0, right: 100 }),
      scrollIntoView() {},
    };
    elements.set(key, item);
    return item;
  }
  const filters = ['all', 'coupe', 'sedan', 'favorites'].map((filter) => {
    const item = element('filter-' + filter);
    item.dataset.filter = filter;
    return item;
  });
  const slides = [0, 1, 2].map((index) => element('slide-' + index));
  const dots = [0, 1, 2].map((index) => element('dot-' + index));
  const document = {
    body: element('body'), documentElement: { scrollHeight: 2000 }, hidden: false,
    querySelector: element,
    querySelectorAll(selector) {
      if (selector === '[data-filter]') return filters;
      if (selector === '.hero-image') return slides;
      if (selector === '.slide-dot') return dots;
      return [];
    },
    addEventListener() {},
  };
  vm.runInNewContext(source, {
    document, window: { matchMedia: () => ({ matches: true, addEventListener() {} }), addEventListener() {}, scrollY: 0, innerHeight: 800 },
    localStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setTimeout: () => 1, clearTimeout() {}, Intl, Date,
  });
  return { element, filters, storage, slides, dots };
}

test('catalog filters and expands', () => {
  const { element, filters } = createPage();
  const grid = element('#car-grid');
  assert.equal((grid.innerHTML.match(/class="car-card"/g) || []).length, 6);
  element('#show-all').fire('click');
  assert.equal((grid.innerHTML.match(/class="car-card"/g) || []).length, 14);
  filters[2].fire('click');
  assert.equal((grid.innerHTML.match(/class="car-card"/g) || []).length, 4);
  assert.match(grid.innerHTML, /BMW M5/);
  assert.equal(element('#show-all').hidden, true);
});

test('search and sorting update the catalog', () => {
  const { element } = createPage();
  element('#car-search').fire('input', { target: { value: 'BMW' } });
  assert.equal((element('#car-grid').innerHTML.match(/class="car-card"/g) || []).length, 2);
  element('#car-sort').fire('change', { target: { value: 'price-low' } });
  assert.ok(element('#car-grid').innerHTML.indexOf('BMW M4') < element('#car-grid').innerHTML.indexOf('BMW M5'));
});

test('price and power filters can be reset', () => {
  const { element } = createPage();
  element('#max-price').fire('change', { target: { value: '10000000' } });
  assert.equal((element('#car-grid').innerHTML.match(/class="car-card"/g) || []).length, 3);
  element('#min-power').fire('change', { target: { value: '600' } });
  assert.match(element('#car-grid').innerHTML, /Chevrolet Camaro/);
  element('#reset-filters').fire('click');
  assert.equal((element('#car-grid').innerHTML.match(/class="car-card"/g) || []).length, 6);
});

test('comparison tray stores selected cars', () => {
  const { element, storage } = createPage();
  const button = element('compare');
  button.dataset.compare = 'bmw';
  element('#car-grid').fire('click', { target: { closest: (selector) => selector === '[data-compare]' ? button : null } });
  assert.equal(storage.get('aurel-compare'), '["bmw"]');
  assert.equal(element('#compare-tray').hidden, false);
  assert.equal(element('#open-compare').disabled, true);
});

test('favorites persist and filter correctly', () => {
  const { element, filters, storage } = createPage();
  const button = element('heart');
  button.dataset.save = 'bmw';
  element('#car-grid').fire('click', { target: { closest: (selector) => selector === '[data-save]' ? button : null } });
  assert.equal(storage.get('aurel-favorites'), '["bmw"]');
  filters[3].fire('click');
  assert.match(element('#car-grid').innerHTML, /BMW M5/);
  assert.doesNotMatch(element('#car-grid').innerHTML, /Mercedes-AMG/);
});

test('carousel controls update the slide and caption', () => {
  const { element, slides } = createPage();
  element('#next-slide').fire('click');
  assert.equal(element('#current-slide').textContent, '02');
  assert.equal(element('#slide-title').textContent, 'Mercedes-AMG GT R');
  assert.equal(slides[1].classList.contains('is-active'), true);
  element('#prev-slide').fire('click');
  element('#prev-slide').fire('click');
  assert.equal(element('#current-slide').textContent, '03');
});

test('local visual assets exist', () => {
  for (const file of ['camaro-dark.jpg', 'mercedes.jpg', 'bmw.jpg', 'porsche.jpg', 'ferrari.jpg', 'bugatti.jpg', 'workshop.jpg', 'mark.svg', 'fonts.css', 'lamborghini.jpg', 'tesla.jpg', 'bmw-m4.jpg', 'audi.jpg', 'nissan.jpg', 'ford.jpg', 'laferrari.jpg', 'ferrari-f8.jpg']) {
    assert.ok(fs.statSync(path.join(root, 'assets', file)).size > 0, file);
  }
  for (let index = 0; index < 7; index++) assert.ok(fs.statSync(path.join(root, 'assets', `font-${index}.ttf`)).size > 0);
  for (const file of ['studio.html', 'studio-bundle.js', 'studio.css']) assert.ok(fs.statSync(path.join(root, file)).size > 0);
});
