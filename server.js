const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary',
};
function createServer() {
  return http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const file = path.join(__dirname, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
  const relative = path.relative(__dirname, file);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    response.writeHead(404).end();
    return;
  }
  if (file.endsWith('bmw-m4.articulated.glb') && /\bgzip\b/.test(request.headers['accept-encoding'] || '') && fs.existsSync(file + '.gz')) {
    response.writeHead(200, {
      'Content-Type': 'model/gltf-binary',
      'Content-Encoding': 'gzip',
      'Vary': 'Accept-Encoding',
    });
    fs.createReadStream(file + '.gz').pipe(response);
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) { response.writeHead(404).end('Not found'); return; }
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    response.end(data);
  });
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  createServer().listen(port, '127.0.0.1', () => console.log(`Aurel Motors: http://127.0.0.1:${port}`));
}
module.exports = { createServer };
