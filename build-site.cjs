const fs = require('node:fs');
const path = require('node:path');
const { absoluteSocialMeta } = require('./social-meta.cjs');
const root = __dirname, out = path.join(root, 'dist');
const configured = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const origin = configured && (/^https?:\/\//i.test(configured) ? configured : 'https://' + configured);
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
const files = [
  'index.html', 'studio.html', 'styles.css', 'details.css', 'mobile.css',
  'service-estimate.css', 'studio.css', 'cars.js', 'app.js', 'service-estimate.js', 'studio-app.js',
];
for (const name of files) {
  const source = path.join(root, name), destination = path.join(out, name);
  if (name.endsWith('.html')) {
    let html = fs.readFileSync(source, 'utf8');
    html = html.replace('content="./index.html"', 'content="./"').replace('content="./studio.html"', 'content="./studio"');
    fs.writeFileSync(destination, absoluteSocialMeta(html, origin));
  } else fs.copyFileSync(source, destination);
}
for (const name of fs.readdirSync(path.join(root, 'assets'))) {
  if (!/\.(jpg|svg|ttf|css)$/i.test(name) && !['bmw-m4.optimized.glb', 'bmw-m4.mobile.glb'].includes(name)) continue;
  fs.copyFileSync(path.join(root, 'assets', name), path.join(out, 'assets', name));
}
console.log('Готово: dist' + (origin ? ' · ' + origin : ' · SITE_URL не задан, ссылки превью относительные'));
