// Servidor para jugar por internet: entrega el juego (dist) y el multijugador (/ws) en la misma dirección.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { attachMultiplayer } = require('../electron/multiplayer.cjs');
const ROOT = path.resolve(__dirname, '..', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg' };
let multiplayer;
const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { return res.writeHead(400).end(); }
  if (url === '/api/online/rooms') {
    const rooms = [...multiplayer.rooms].map(([room, players]) => ({ room, count: players.size }));
    return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ rooms, totalPlayers: multiplayer.totalPlayers }));
  }
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT + path.sep)) return res.writeHead(403).end();
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});
multiplayer = attachMultiplayer(server);
const port = process.env.PORT || 3000;
server.listen(port, '0.0.0.0', () => console.log('Drive With Lag en línea, puerto ' + port));
