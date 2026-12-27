const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server');

test('serves the page and its local assets', async () => {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Aurel Motors/);
    const image = await fetch(base + '/assets/camaro-dark.jpg');
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/jpeg');
    const missing = await fetch(base + '/missing-file');
    assert.equal(missing.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
