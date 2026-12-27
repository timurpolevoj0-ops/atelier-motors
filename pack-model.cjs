const fs = require('node:fs');
const path = require('node:path');
const assets = path.join(__dirname, 'assets');
const data = fs.readFileSync(path.join(assets, 'bmw-m4.articulated.glb')).toString('base64');
fs.writeFileSync(path.join(assets, 'bmw-m4.local.js'), 'window.AurelShowroomModel="' + data + '";\n');
