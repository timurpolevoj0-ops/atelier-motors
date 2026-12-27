const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { pipeline } = require('node:stream');
const { absoluteSocialMeta } = require('./social-meta.cjs');

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary',
};
function acceptsGzip(value = '') {
  return value.split(',').some(entry => {
    const [encoding, ...parameters] = entry.trim().toLowerCase().split(';');
    return encoding === 'gzip' && !parameters.some(p => /^\s*q\s*=\s*0(?:\.0*)?\s*$/.test(p));
  });
}
function createServer() {
  return http.createServer((request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
    catch { response.writeHead(400).end(); return; }
    const file = path.resolve(__dirname, '.' + (pathname === '/' ? '/index.html' : pathname));
    const relative = path.relative(__dirname, file);
    if (relative.startsWith('..') || path.isAbsolute(relative)) { response.writeHead(404).end(); return; }
    fs.stat(file, (error, stat) => {
      if (error || !stat.isFile()) { response.writeHead(404).end('Not found'); return; }
      const ext = path.extname(file).toLowerCase();
      const headers = {
        'Content-Type': types[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : ext === '.glb' ? 'public, max-age=86400' : 'public, max-age=3600',
      };
      if (ext === '.html') {
        fs.readFile(file, 'utf8', (readError, html) => {
          if (readError) { response.writeHead(404).end(); return; }
          const origin = process.env.SITE_URL || 'http://' + (request.headers.host || '127.0.0.1');
          const body = absoluteSocialMeta(html, origin);
          response.writeHead(200, headers).end(request.method === 'HEAD' ? undefined : body);
        });
        return;
      }
      const gzip = ext === '.glb' && acceptsGzip(request.headers['accept-encoding']);
      if (ext === '.glb') headers.Vary = 'Accept-Encoding';
      if (gzip) headers['Content-Encoding'] = 'gzip';
      else headers['Content-Length'] = stat.size;
      response.writeHead(200, headers);
      if (request.method === 'HEAD') { response.end(); return; }
      const source = fs.createReadStream(file);
      const streams = gzip ? [source, zlib.createGzip({ level: 4 }), response] : [source, response];
      pipeline(...streams, error => { if (error && !response.destroyed) response.destroy(error); });
    });
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  createServer().listen(port, '127.0.0.1', () => console.log(`Aurel Motors: http://127.0.0.1:${port}`));
}
module.exports = { createServer };
