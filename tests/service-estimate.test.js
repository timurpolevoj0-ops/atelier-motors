const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, services, packages } = require('../service-estimate.js');

test('service estimate adds selected work and duration once', () => {
  const result = calculate('coupe', ['diagnostics', 'oil', 'oil', 'unknown']);
  assert.equal(result.items.length, 2);
  assert.equal(result.total, 32500);
  assert.equal(result.minutes, 210);
});

test('vehicle class changes price and empty selection is free', () => {
  assert.equal(calculate('suv', ['oil']).total, 29300);
  assert.equal(calculate('sedan', []).total, 0);
  assert.equal(calculate('sedan', []).minutes, 0);
});

test('all service packages refer to available work', () => {
  for (const ids of Object.values(packages)) {
    assert.ok(ids.length);
    for (const id of ids) assert.ok(services.some(service => service.id === id));
  }
});
