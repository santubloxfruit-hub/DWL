const http = require('node:http');
const {attachMultiplayer} = require('../electron/multiplayer.cjs');

const port = Number(process.env.PORT || 3000);
let multiplayer;

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  if (pathname === '/health' || pathname === '/') {
    res.writeHead(200, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'});
    res.end(JSON.stringify({ok: true, service: 'Drive With Lag multiplayer', players: multiplayer?.totalPlayers || 0}));
    return;
  }
  if (pathname === '/api/online/rooms') {
    const rooms = Array.from(multiplayer.rooms.entries()).map(([room, players]) => ({room, count: players.size}));
    res.writeHead(200, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'});
    res.end(JSON.stringify({rooms, totalPlayers: multiplayer.totalPlayers}));
    return;
  }
  res.writeHead(404, {'content-type': 'application/json; charset=utf-8'});
  res.end(JSON.stringify({error: 'Not found'}));
});

multiplayer = attachMultiplayer(server);
server.listen(port, '0.0.0.0', () => {
  console.log('DWL multiplayer server listening on port ' + port);
});

function shutdown() {
  multiplayer.close().finally(() => server.close(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
