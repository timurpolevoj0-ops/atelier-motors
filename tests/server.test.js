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
    const html = await page.text();
    assert.match(html, /Aurel Motors/);
    assert.ok(html.includes('property="og:image" content="' + base + '/assets/camaro-dark.jpg"'));
    const image = await fetch(base + '/assets/camaro-dark.jpg');
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/jpeg');
    assert.match(image.headers.get('cache-control'), /max-age/);
    const model = await fetch(base + '/assets/bmw-m4.optimized.glb', { method: 'HEAD', headers: { 'Accept-Encoding': 'gzip' } });
    assert.equal(model.headers.get('content-encoding'), 'gzip');
    assert.equal(model.headers.get('vary'), 'Accept-Encoding');
    const uncompressed = await fetch(base + '/assets/bmw-m4.optimized.glb', { method: 'HEAD', headers: { 'Accept-Encoding': 'gzip;q=0' } });
    assert.equal(uncompressed.headers.get('content-encoding'), null);
    assert.ok(Number(uncompressed.headers.get('content-length')) > 0);
    const missing = await fetch(base + '/missing-file');
    assert.equal(missing.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
