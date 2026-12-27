// Illustrative workshop prices and durations.
(function () {
  const services = [
    { id: 'diagnostics', name: 'Комплексная диагностика', description: 'Проверка систем и осмотр ходовой', price: 8500, minutes: 90 },
    { id: 'oil', name: 'Замена масла и фильтров', description: 'Работа и базовые расходные материалы', price: 24000, minutes: 120 },
    { id: 'brakes', name: 'Обслуживание тормозов', description: 'Осмотр и обслуживание механизмов', price: 16000, minutes: 120 },
    { id: 'alignment', name: 'Развал-схождение', description: 'Проверка и регулировка углов колёс', price: 11000, minutes: 90 },
    { id: 'detail', name: 'Детейлинг кузова', description: 'Очистка и деликатная полировка', price: 38000, minutes: 360 },
    { id: 'protect', name: 'Защитное покрытие', description: 'Подготовка и нанесение покрытия', price: 52000, minutes: 480 },
  ];
  const multipliers = { coupe: 1, sedan: 1.08, suv: 1.22 };
  const packages = {
    maintenance: ['diagnostics', 'oil', 'brakes'],
    inspection: ['diagnostics', 'alignment'],
    protection: ['detail', 'protect'],
  };
  function calculate(vehicle, ids) {
    const chosen = services.filter((service) => ids.includes(service.id));
    const multiplier = multipliers[vehicle] || 1;
    return {
      items: chosen.map((service) => ({ ...service, cost: Math.round(service.price * multiplier / 100) * 100 })),
      total: chosen.reduce((sum, service) => sum + Math.round(service.price * multiplier / 100) * 100, 0),
      minutes: chosen.reduce((sum, service) => sum + service.minutes, 0),
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { services, packages, calculate };
  if (typeof document === 'undefined') return;

  const find = (selector) => document.querySelector(selector);
  const money = (amount) => new Intl.NumberFormat('ru-RU').format(amount) + ' ₽';
  const duration = (minutes) => {
    const hours = Math.floor(minutes / 60), rest = minutes % 60;
    return [hours ? hours + ' ч' : '', rest ? rest + ' мин' : ''].filter(Boolean).join(' ');
  };
  const vehicleNames = { coupe: 'Купе', sedan: 'Седан', suv: 'Кроссовер' };
  let vehicle = 'coupe', selected = new Set(['diagnostics']);
  function render() {
    const result = calculate(vehicle, [...selected]);
    find('#estimate-services').innerHTML = services.map((service) => {
      const cost = Math.round(service.price * multipliers[vehicle] / 100) * 100;
      return `<button class="estimate-service" type="button" data-service="${service.id}" aria-pressed="${selected.has(service.id)}">
        <span class="estimate-check" aria-hidden="true">✓</span>
        <span class="estimate-service-name"><strong>${service.name}</strong><small>${service.description}</small></span>
        <span class="estimate-service-price">${money(cost)}<small>${duration(service.minutes)}</small></span>
      </button>`;
    }).join('');
    document.querySelectorAll('[data-vehicle]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.vehicle === vehicle)));
    document.querySelectorAll('[data-package]').forEach((button) => {
      const ids = packages[button.dataset.package];
      button.setAttribute('aria-pressed', String(ids.length === selected.size && ids.every((id) => selected.has(id))));
    });
    find('#estimate-total').textContent = money(result.total);
    find('#estimate-duration').textContent = result.items.length ? 'Около ' + duration(result.minutes) : 'Выберите работы';
    find('#estimate-selected').innerHTML = result.items.length
      ? result.items.map((item) => `<div><span>${item.name}</span><strong>${money(item.cost)}</strong></div>`).join('')
      : '<p>В расчёте пока нет работ.</p>';
    find('#estimate-book').disabled = result.items.length === 0;
  }
  find('#vehicle-classes').addEventListener('click', (event) => {
    const button = event.target.closest('[data-vehicle]');
    if (button && button.dataset.vehicle in multipliers) { vehicle = button.dataset.vehicle; render(); }
  });
  find('.estimate-presets').addEventListener('click', (event) => {
    const button = event.target.closest('[data-package]');
    if (button && packages[button.dataset.package]) { selected = new Set(packages[button.dataset.package]); render(); }
  });
  find('#estimate-services').addEventListener('click', (event) => {
    const button = event.target.closest('[data-service]');
    if (!button) return;
    const id = button.dataset.service;
    if (selected.has(id)) selected.delete(id); else selected.add(id);
    render();
    find('#estimate-services [data-service="' + id + '"]').focus({ preventScroll: true });
  });
  find('#estimate-reset').addEventListener('click', () => { vehicle = 'coupe'; selected.clear(); render(); });
  find('#estimate-book').addEventListener('click', () => {
    const result = calculate(vehicle, [...selected]);
    if (!result.items.length) return;
    const summary = vehicleNames[vehicle] + '. ' + result.items.map((item) => item.name).join(', ') +
      '. Ориентировочно ' + money(result.total) + ', ' + duration(result.minutes) + '.';
    document.dispatchEvent(new CustomEvent('aurel:estimate-book', { detail: summary }));
  });
  render();
})();
