const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const price = (amount) => `${new Intl.NumberFormat('ru-RU').format(amount)} ₽`;
const specs = (car) => `<div class="card-specs"><span>${car.year} г.</span><span>${car.power} л. с.</span><span>${car.engine}</span></div>`;
const grid = document.querySelector('#car-grid');
const showAll = document.querySelector('#show-all');
const filters = [...document.querySelectorAll('[data-filter]')];
let activeFilter = 'all';
let expanded = false;
let search = '';
let sort = 'featured';
let maxPrice = Infinity;
let minPower = 0;
let saved = new Set();
let compared = new Set();
let recent = [];
try {
  const stored = JSON.parse(localStorage.getItem('aurel-recent') || '[]');
  if (Array.isArray(stored)) recent = [...new Set(stored.filter(id => cars.some(car => car.id === id)))].slice(0, 4);
} catch { /* Keep history in memory. */ }
try {
  const stored = JSON.parse(localStorage.getItem('aurel-favorites') || '[]');
  if (Array.isArray(stored)) saved = new Set(stored.filter((id) => cars.some((car) => car.id === id)));
} catch { /* Storage can be unavailable in private browsing. */ }
try {
  const stored = JSON.parse(localStorage.getItem('aurel-compare') || '[]');
  if (Array.isArray(stored)) compared = new Set(stored.filter((id) => cars.some((car) => car.id === id)).slice(0, 3));
} catch { /* Keep comparison in memory. */ }

const normalize = (value) => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
function getVisibleCars() {
  const result = cars.filter((car) =>
    (activeFilter === 'all' || car.type === activeFilter || (activeFilter === 'favorites' && saved.has(car.id))) &&
    normalize(car.name).includes(normalize(search)) && car.price <= maxPrice && car.power >= minPower
  );
  const sorts = {
    'price-low': (a, b) => a.price - b.price,
    'price-high': (a, b) => b.price - a.price,
    year: (a, b) => b.year - a.year,
    power: (a, b) => b.power - a.power,
  };
  if (sorts[sort]) result.sort(sorts[sort]);
  return result;
}

function renderCars() {
  const results = getVisibleCars();
  const canExpand = activeFilter === 'all' && results.length > 6;
  const visible = canExpand && !expanded ? results.slice(0, 6) : results;
  grid.innerHTML = visible.length ? visible.map((car, index) => `
    <article class="car-card" style="--car-accent:${car.accent};animation-delay:${Math.min(index, 6) * 35}ms">
      <div class="card-photo">
        <button class="card-photo-open" type="button" data-car="${car.id}" aria-label="Подробнее о ${car.name}"><img src="assets/${car.image}" alt="${car.name}" loading="lazy"></button>
        <span class="card-tag"><i></i>${car.tag}</span>
        <button class="heart-button ${saved.has(car.id) ? 'is-saved' : ''}" type="button" data-save="${car.id}" aria-label="${saved.has(car.id) ? 'Убрать из избранного' : 'В избранное'}: ${car.name}" aria-pressed="${saved.has(car.id)}">${icon('heart')}</button>
        ${car.id === 'bmw-m4' ? '<a class="tour-badge" href="studio.html">3D-тур ↗</a>' : ''}
      </div>
      <div class="card-body">
        <h3 class="card-title">${car.name}</h3>
        ${specs(car)}
        <div class="card-color"><i></i>${car.color}</div>
        <div class="card-bottom"><span class="card-price">${price(car.price)}</span>
          <div class="card-controls">
            <button class="card-open compare-button ${compared.has(car.id) ? 'is-selected' : ''}" type="button" data-compare="${car.id}" aria-label="Сравнить ${car.name}" aria-pressed="${compared.has(car.id)}" title="Добавить к сравнению">${icon('compare')}</button>
            <button class="card-open" type="button" data-car="${car.id}" aria-label="Подробнее о ${car.name}">${icon('up')}</button>
          </div>
        </div>
      </div>
    </article>`).join('') : `<div class="empty-state">${activeFilter === 'favorites' && !search ? 'В избранном пока нет автомобилей. Добавьте их с помощью значка сердца.' : 'Автомобили не найдены. Попробуйте изменить поиск или фильтр.'}</div>`;
  document.querySelector('#favorite-count').textContent = saved.size;
  document.querySelector('#result-count').textContent = `Найдено: ${results.length}`;
  showAll.hidden = !canExpand;
  showAll.innerHTML = expanded ? `Свернуть коллекцию ${icon('right')}` : `Показать ещё ${Math.max(0, results.length - 6)} ${icon('right')}`;
}

function setFilter(filter) {
  activeFilter = filter;
  expanded = false;
  filters.forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  renderCars();
}
filters.forEach((button) => button.addEventListener('click', () => setFilter(button.dataset.filter)));
document.querySelector('#car-search').addEventListener('input', (event) => {
  search = event.target.value;
  expanded = false;
  renderCars();
});
document.querySelector('#car-sort').addEventListener('change', (event) => {
  sort = event.target.value;
  expanded = false;
  renderCars();
});
const advancedToggle = document.querySelector('#advanced-toggle');
const advancedPanel = document.querySelector('#advanced-filters');
advancedToggle.addEventListener('click', () => {
  advancedPanel.hidden = !advancedPanel.hidden;
  advancedToggle.setAttribute('aria-expanded', String(!advancedPanel.hidden));
});
document.querySelector('#max-price').addEventListener('change', (event) => {
  maxPrice = Number(event.target.value) || Infinity;
  expanded = false;
  renderCars();
});
document.querySelector('#min-power').addEventListener('change', (event) => {
  minPower = Number(event.target.value) || 0;
  expanded = false;
  renderCars();
});
document.querySelector('#reset-filters').addEventListener('click', () => {
  maxPrice = Infinity;
  minPower = 0;
  document.querySelector('#max-price').value = '';
  document.querySelector('#min-power').value = '';
  expanded = false;
  renderCars();
  notify('Параметры сброшены');
});
showAll.addEventListener('click', () => {
  expanded = !expanded;
  renderCars();
  if (!expanded) document.querySelector('.filters').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
grid.addEventListener('click', (event) => {
  const saveButton = event.target.closest('[data-save]');
  const carButton = event.target.closest('[data-car]');
  const compareButton = event.target.closest('[data-compare]');
  if (saveButton) {
    const id = saveButton.dataset.save;
    if (saved.has(id)) saved.delete(id); else saved.add(id);
    try { localStorage.setItem('aurel-favorites', JSON.stringify([...saved])); } catch { /* Keep in memory. */ }
    if (activeFilter === 'favorites') {
      renderCars();
    } else {
      const car = cars.find((item) => item.id === id);
      saveButton.classList.toggle('is-saved', saved.has(id));
      saveButton.setAttribute('aria-pressed', String(saved.has(id)));
      saveButton.setAttribute('aria-label', `${saved.has(id) ? 'Убрать из избранного' : 'В избранное'}: ${car.name}`);
      document.querySelector('#favorite-count').textContent = saved.size;
    }
    notify(saved.has(id) ? 'Добавлено в избранное' : 'Удалено из избранного');
  }
  if (compareButton) toggleCompare(compareButton.dataset.compare);
  if (carButton) openCar(carButton.dataset.car);
});
renderCars();

const modal = document.querySelector('#modal');
const modalContent = document.querySelector('#modal-content');
function showModal() {
  if (!modal.open) modal.showModal();
  document.body.classList.add('modal-open');
}
function renderRecent() {
  document.querySelector('#recently-viewed').hidden = recent.length === 0;
  document.querySelector('#recent-list').innerHTML = recent.map(id => {
    const car = cars.find(item => item.id === id);
    return `<button class="recent-item" type="button" data-recent="${id}"><img src="assets/${car.image}" alt="">${car.name}</button>`;
  }).join('');
}
function rememberCar(id) {
  recent = [id, ...recent.filter(item => item !== id)].slice(0, 4);
  try { localStorage.setItem('aurel-recent', JSON.stringify(recent)); } catch { /* Keep history in memory. */ }
  renderRecent();
}
document.querySelector('#recent-list').addEventListener('click', event => {
  const button = event.target.closest('[data-recent]');
  if (button) openCar(button.dataset.recent);
});
document.querySelector('#clear-recent').addEventListener('click', () => {
  recent = [];
  try { localStorage.removeItem('aurel-recent'); } catch { /* Keep history in memory. */ }
  renderRecent();
});
renderRecent();
function openCar(id) {
  const car = cars.find((item) => item.id === id);
  if (!car) return;
  rememberCar(id);
  modalContent.innerHTML = `<div class="eyebrow section-kicker"><span class="gold-line"></span> Коллекция Aurel</div>
    <h2>${car.name}</h2><img class="modal-photo" src="assets/${car.image}" alt="${car.name}">
    ${specs(car)}<p class="modal-lead">Привод — ${car.drive.toLowerCase()}. Для подробной информации и осмотра оставьте заявку.</p>
    <div class="modal-price">${price(car.price)}</div>
    <div class="modal-actions"><button class="button button-gold" type="button" id="book-car">Записаться на осмотр ${icon('up')}</button>
    ${car.id === 'bmw-m4' ? '<a class="button button-outline" href="studio.html">Открыть 3D-тур ↗</a>' : ''}
    <button class="button button-outline" type="button" id="share-car">Ссылка на автомобиль</button></div>
    <div class="share-field" id="share-field" hidden><input id="share-url" aria-label="Ссылка на автомобиль" readonly><button class="button button-outline" id="copy-car-link" type="button">Копировать</button></div>`;
  showModal();
  document.querySelector('#book-car').addEventListener('click', () => openBooking(car.name));
  document.querySelector('#share-car').addEventListener('click', () => {
    if (!window.location) return;
    const url = new URL(window.location.href);
    url.searchParams.set('car', id); url.hash = '';
    const field = document.querySelector('#share-url');
    field.value = url.href;
    document.querySelector('#share-field').hidden = false;
    field.focus(); field.select();
  });
  document.querySelector('#copy-car-link').addEventListener('click', async () => {
    const field = document.querySelector('#share-url');
    try {
      await navigator.clipboard.writeText(field.value);
      notify('Ссылка скопирована');
    } catch {
      field.focus(); field.select();
      notify('Скопируйте выделенную ссылку');
    }
  });
}
function openBooking(subject = 'Консультация', comment = '') {
  const options = ['Консультация', 'Автосервис', ...cars.map((car) => car.name)];
  modalContent.innerHTML = `<div class="eyebrow section-kicker"><span class="gold-line"></span> Aurel Motors</div>
    <h2>Оставить заявку</h2><p class="modal-lead">Заполните форму, чтобы оформить демонстрационную заявку.</p>
    <form class="booking-form">
      <label>Ваше имя<input name="name" autocomplete="name" required maxlength="80" placeholder="Имя"></label>
      <label>Телефон<input name="phone" type="tel" autocomplete="tel" required minlength="6" maxlength="30" placeholder="+7 (___) ___-__-__"></label>
      <label>Что вас интересует<select name="subject">${options.map((option) => `<option ${option === subject ? 'selected' : ''}>${option}</option>`).join('')}</select></label>
      <label>Комментарий<textarea name="comment" maxlength="500" placeholder="По желанию"></textarea></label>
      <button class="button button-gold" type="submit">Сохранить заявку ${icon('up')}</button>
      <p class="form-note">Демонстрационная форма. Данные сохраняются только в этом браузере.</p>
    </form>`;
  showModal();
  modalContent.querySelector('textarea[name="comment"]').value = comment;
  modalContent.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    let persisted = false;
    try {
      const entries = JSON.parse(localStorage.getItem('aurel-bookings') || '[]');
      if (Array.isArray(entries)) {
        entries.push({ ...data, created: new Date().toISOString() });
        localStorage.setItem('aurel-bookings', JSON.stringify(entries));
        persisted = true;
      }
    } catch { /* The form still confirms the session submission. */ }
    modalContent.innerHTML = `<div class="success-mark">${icon('check')}</div><h2>Заявка оформлена</h2>
      <p class="modal-lead">${persisted ? 'Заявка сохранена в этом браузере.' : 'Заявка принята для демонстрации в текущем сеансе.'}</p>
      <button class="button button-gold" type="button" id="done-booking">Готово ${icon('check')}</button>`;
    document.querySelector('#done-booking').addEventListener('click', () => modal.close());
  });
}
document.querySelectorAll('[data-book]').forEach((button) => button.addEventListener('click', () => openBooking(button.dataset.book)));
document.addEventListener('aurel:estimate-book', (event) => openBooking('Автосервис', event.detail));
document.querySelector('.modal-close').addEventListener('click', () => modal.close());
modal.addEventListener('close', () => document.body.classList.remove('modal-open'));
modal.addEventListener('click', (event) => {
  if (event.target === modal) {
    const rect = modal.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
  }
});

const slides = [...document.querySelectorAll('.hero-image')];
const dots = [...document.querySelectorAll('.slide-dot')];
const slideNames = ['Chevrolet Camaro ZL1', 'Mercedes-AMG GT R', 'Porsche Panamera Turbo', 'Lamborghini Huracán', 'Ferrari F8 Tributo'];
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let slide = 0;
let playing = !motion.matches;
let timer;
function scheduleSlide() {
  clearTimeout(timer);
  if (playing && !document.hidden) timer = setTimeout(() => changeSlide(slide + 1), 9000);
}
function changeSlide(index) {
  slide = (index + slides.length) % slides.length;
  slides.forEach((image, i) => image.classList.toggle('is-active', i === slide));
  dots.forEach((dot, i) => {
    dot.classList.toggle('is-active', i === slide);
    if (i === slide) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current');
  });
  document.querySelector('#current-slide').textContent = String(slide + 1).padStart(2, '0');
  document.querySelector('#slide-title').textContent = slideNames[slide];
  scheduleSlide();
}
function updatePlayback() {
  const button = document.querySelector('#toggle-slide');
  button.innerHTML = icon(playing ? 'pause' : 'play');
  button.setAttribute('aria-label', playing ? 'Остановить автоматическую смену слайдов' : 'Включить автоматическую смену слайдов');
  scheduleSlide();
}
document.querySelector('#prev-slide').addEventListener('click', () => changeSlide(slide - 1));
document.querySelector('#next-slide').addEventListener('click', () => changeSlide(slide + 1));
dots.forEach((dot, index) => dot.addEventListener('click', () => changeSlide(index)));
document.querySelector('#toggle-slide').addEventListener('click', () => { playing = !playing; updatePlayback(); });
document.addEventListener('visibilitychange', scheduleSlide);
motion.addEventListener('change', () => { playing = !motion.matches; updatePlayback(); });
updatePlayback();
const hero = document.querySelector('.hero');
let swipeStart = null;
hero.addEventListener('touchstart', event => {
  if (event.touches.length !== 1 || event.target.closest('button, a')) { swipeStart = null; return; }
  swipeStart = [event.touches[0].clientX, event.touches[0].clientY];
}, { passive: true });
hero.addEventListener('touchend', event => {
  if (!swipeStart || !event.changedTouches.length) return;
  const dx = event.changedTouches[0].clientX - swipeStart[0];
  const dy = event.changedTouches[0].clientY - swipeStart[1];
  swipeStart = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) changeSlide(slide + (dx < 0 ? 1 : -1));
}, { passive: true });
hero.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });

const menuToggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.main-nav');
function closeMenu() {
  nav.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Открыть меню');
  menuToggle.innerHTML = icon('menu');
}
menuToggle.addEventListener('click', () => {
  if (nav.classList.contains('is-open')) { closeMenu(); return; }
  nav.classList.add('is-open');
  menuToggle.setAttribute('aria-expanded', 'true');
  menuToggle.setAttribute('aria-label', 'Закрыть меню');
  menuToggle.innerHTML = icon('close');
});
nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
document.addEventListener('pointerdown', event => {
  if (nav.classList.contains('is-open') && !nav.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
window.addEventListener('resize', () => { if (window.innerWidth > 700) closeMenu(); });

if ('IntersectionObserver' in window) {
  if (!motion.matches) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach((element) => {
      if (element.getBoundingClientRect().top > window.innerHeight) {
        element.classList.add('will-reveal');
        revealObserver.observe(element);
      }
    });
  }
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        nav.querySelectorAll('a').forEach((link) => {
          if (link.getAttribute('href') === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      }
    });
  }, { rootMargin: '-20% 0px -55% 0px' });
  document.querySelectorAll('main > section').forEach((section) => navObserver.observe(section));
}
document.querySelectorAll('.service-list details').forEach((detail) => {
  detail.addEventListener('toggle', () => {
    if (detail.open) document.querySelectorAll('.service-list details').forEach((other) => { if (other !== detail) other.open = false; });
  });
});

let toastTimer;
function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
}
function updateCompareTray() {
  const tray = document.querySelector('#compare-tray');
  tray.hidden = compared.size === 0;
  document.body.classList.toggle('compare-active', compared.size > 0);
  document.querySelector('#compare-count').textContent = `${compared.size} из 3 автомобилей`;
  document.querySelector('#compare-preview').innerHTML = [...compared].map((id) => {
    const car = cars.find((item) => item.id === id);
    return `<img src="assets/${car.image}" alt="${car.name}">`;
  }).join('');
  document.querySelector('#open-compare').disabled = compared.size < 2;
  try { localStorage.setItem('aurel-compare', JSON.stringify([...compared])); } catch { /* Keep in memory. */ }
}
function toggleCompare(id) {
  if (!cars.some((car) => car.id === id)) return;
  if (compared.has(id)) compared.delete(id);
  else {
    if (compared.size >= 3) { notify('Можно сравнить до трёх автомобилей'); return; }
    compared.add(id);
  }
  updateCompareTray();
  renderCars();
  notify(compared.has(id) ? 'Добавлено к сравнению' : 'Удалено из сравнения');
}
document.querySelector('#clear-compare').addEventListener('click', () => {
  compared.clear();
  updateCompareTray();
  renderCars();
  notify('Сравнение очищено');
});
document.querySelector('#open-compare').addEventListener('click', () => {
  const selected = [...compared].map((id) => cars.find((car) => car.id === id));
  if (selected.length < 2) return;
  const rows = [
    ['Цена', (car) => price(car.price)],
    ['Год', (car) => car.year],
    ['Мощность', (car) => car.power + ' л. с.'],
    ['Двигатель', (car) => car.engine],
    ['Привод', (car) => car.drive],
    ['Цвет', (car) => car.color],
  ];
  modalContent.innerHTML = `<div class="eyebrow section-kicker"><span class="gold-line"></span> Коллекция Aurel</div>
    <h2>Сравнение</h2><p class="modal-lead">Основные характеристики выбранных автомобилей.</p>
    <div class="compare-table-wrap"><table class="compare-table"><thead><tr><th></th>
      ${selected.map((car) => `<th><img src="assets/${car.image}" alt=""><span>${car.name}</span></th>`).join('')}
    </tr></thead><tbody>${rows.map(([label, value]) => `<tr><th scope="row">${label}</th>${selected.map((car) => `<td>${value(car)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  showModal();
});
updateCompareTray();

const backTop = document.querySelector('#back-top');
function updateScroll() {
  const root = document.documentElement;
  const range = root.scrollHeight - window.innerHeight;
  const progress = range > 0 ? Math.min(1, window.scrollY / range) : 0;
  document.querySelector('.scroll-progress').style.transform = `scaleX(${progress})`;
  backTop.hidden = window.scrollY < 600;
}
window.addEventListener('scroll', updateScroll, { passive: true });
backTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: motion.matches ? 'auto' : 'smooth' }));
updateScroll();
if (window.location) {
  const linkedCar = new URL(window.location.href).searchParams.get('car');
  if (linkedCar && cars.some(car => car.id === linkedCar)) openCar(linkedCar);
}
