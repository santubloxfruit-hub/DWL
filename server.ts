import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {WebSocket, WebSocketServer} from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

interface PlayerState {
  id: string;
  name: string;
  room: string;
  color: string;
  bikeIdx: number;
  x: number;
  y: number;
  z: number;
  h: number;
  lean: number;
  wh: number;
  v: number;
  gear: number;
  rpm: number;
  steer: number;
  sus0: number;
  sus1: number;
  fall: boolean;
  eng: boolean;
  foot: boolean;
  fx: number;
  fz: number;
  fh: number;
  tuck: number;
  hang: number;
  thr: number;
  brk: number;
  light: boolean;
  revWalk: number;
  updatedAt: number;
}

interface ClientMeta {
  id: string;
  room: string;
  ws: WebSocket;
  isAlive: boolean;
}

const COLORS = [
  '#ef4444',
  '#38bdf8',
  '#22c55e',
  '#f59e0b',
  '#a855f7',
  '#f97316',
  '#ec4899',
  '#14b8a6',
];

const rooms = new Map<string, Map<string, PlayerState>>();
const clients = new Map<WebSocket, ClientMeta>();
let nextId = 1;

function clamp(n: number, min: number, max: number, fallback = 0): number {
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

function cleanRoom(raw: unknown): string {
  const s = String(raw ?? 'LIBRE')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
  return s || 'LIBRE';
}

function cleanName(raw: unknown, id: string): string {
  const s = String(raw ?? '')
    .trim()
    .replace(/[<>&"'`]/g, '')
    .slice(0, 16);
  return s || `Piloto ${id}`;
}

function getRoom(roomId: string): Map<string, PlayerState> {
  let r = rooms.get(roomId);
  if (!r) {
    r = new Map<string, PlayerState>();
    rooms.set(roomId, r);
  }
  return r;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(roomId: string, payload: unknown, exceptWs?: WebSocket): void {
  const raw = JSON.stringify(payload);
  for (const [ws, meta] of clients) {
    if (meta.room === roomId && ws !== exceptWs && ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function removeClient(ws: WebSocket): void {
  const meta = clients.get(ws);
  if (!meta) return;
  clients.delete(ws);
  const room = rooms.get(meta.room);
  if (room) {
    room.delete(meta.id);
    if (room.size === 0) {
      rooms.delete(meta.room);
    }
  }
  broadcastRoom(meta.room, {type: 'player:left', id: meta.id});
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    const p = req.path.toLowerCase();
    if (
      p === '/' ||
      p.endsWith('.html') ||
      p === '/sw.js' ||
      p === '/registersw.js' ||
      p === '/manifest.webmanifest'
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  app.get('/api/online/rooms', (_req, res) => {
    const list = Array.from(rooms.entries()).map(([room, map]) => ({
      room,
      count: map.size,
    }));
    res.json({rooms: list, totalPlayers: clients.size});
  });

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    // Serve a lightweight /@vite/client shim when HMR is disabled so the browser
    // never opens a failing WebSocket to port 24678 through the reverse proxy.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheets = new Map();
export function updateStyle(id, content) {
  let style = sheets.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheets.set(id, style);
  }
  if (style.textContent !== content) style.textContent = content;
}
export function removeStyle(id) {
  const style = sheets.get(id);
  if (style) {
    document.head.removeChild(style);
    sheets.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        etag: true,
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath).toLowerCase();
          if (
            base.endsWith('.html') ||
            base === 'sw.js' ||
            base === 'registersw.js' ||
            base === 'manifest.webmanifest'
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        },
      }),
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/') || req.path.startsWith('/api/')) {
        res.status(404).send('Not found');
        return;
      }
      const idx = path.join(distDir, 'index.html');
      if (fs.existsSync(idx)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.sendFile(idx);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({noServer: true});

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {
      socket.destroy();
    });
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
    }
  });

  wss.on('error', (err) => {
    console.error('WebSocketServer error:', err);
  });

  wss.on('connection', (ws: WebSocket) => {
    const id = String(nextId++);
    const color = COLORS[Number(id) % COLORS.length];
    let currentRoom = '';
    const meta: ClientMeta = {id, room: '', ws, isAlive: true};
    clients.set(ws, meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendJson(ws, {type: 'pong', t: msg.t ?? Date.now()});
        return;
      }

      if (msg.type === 'join') {
        const nextRoom = cleanRoom(msg.room);
        const name = cleanName(msg.name, id);
        const bikeIdx = Math.round(clamp(Number(msg.bikeIdx), 0, 4, 0));

        if (currentRoom && currentRoom !== nextRoom) {
          const prev = rooms.get(currentRoom);
          if (prev) {
            prev.delete(id);
            if (prev.size === 0) rooms.delete(currentRoom);
          }
          broadcastRoom(currentRoom, {type: 'player:left', id}, ws);
        }

        currentRoom = nextRoom;
        meta.room = nextRoom;
        const room = getRoom(nextRoom);
        const state: PlayerState = {
          id,
          name,
          room: nextRoom,
          color,
          bikeIdx,
          x: clamp(Number(msg.x), -2500, 2500, 0),
          y: clamp(Number(msg.y), -50, 500, 0),
          z: clamp(Number(msg.z), -2500, 2500, 0),
          h: clamp(Number(msg.h), -10, 10, 0),
          lean: clamp(Number(msg.lean), -1.4, 1.4, 0),
          wh: clamp(Number(msg.wh), -0.5, 1.4, 0),
          v: clamp(Number(msg.v), 0, 150, 0),
          gear: Math.round(clamp(Number(msg.gear), 1, 6, 1)),
          rpm: clamp(Number(msg.rpm), 0, 18000, 1400),
          steer: clamp(Number(msg.steer), -0.8, 0.8, 0),
          sus0: clamp(Number(msg.sus0), -0.15, 0.15, 0),
          sus1: clamp(Number(msg.sus1), -0.15, 0.15, 0),
          fall: Boolean(msg.fall),
          eng: msg.eng !== false,
          foot: Boolean(msg.foot),
          fx: clamp(Number(msg.fx), -2500, 2500, clamp(Number(msg.x), -2500, 2500, 0)),
          fz: clamp(Number(msg.fz), -2500, 2500, clamp(Number(msg.z), -2500, 2500, 0)),
          fh: clamp(Number(msg.fh), -10, 10, clamp(Number(msg.h), -10, 10, 0)),
          tuck: clamp(Number(msg.tuck), -0.5, 1.2, 0),
          hang: clamp(Number(msg.hang), -1.2, 1.2, 0),
          thr: clamp(Number(msg.thr), 0, 1, 0),
          brk: clamp(Number(msg.brk), 0, 1, 0),
          light: msg.light !== false,
          revWalk: clamp(Number(msg.revWalk), 0, 1, 0),
          updatedAt: Date.now(),
        };
        room.set(id, state);

        const existing = Array.from(room.values()).filter((p) => p.id !== id);
        sendJson(ws, {type: 'init', selfId: id, room: nextRoom, color, players: existing});
        broadcastRoom(nextRoom, {type: 'player:joined', player: state}, ws);
        return;
      }

      if (msg.type === 'state' && currentRoom) {
        const room = rooms.get(currentRoom);
        const player = room?.get(id);
        if (!player) return;

        player.x = clamp(Number(msg.x), -2500, 2500, player.x);
        player.y = clamp(Number(msg.y), -50, 500, player.y);
        player.z = clamp(Number(msg.z), -2500, 2500, player.z);
        player.h = clamp(Number(msg.h), -10, 10, player.h);
        player.lean = clamp(Number(msg.lean), -1.4, 1.4, player.lean);
        player.wh = clamp(Number(msg.wh), -0.5, 1.4, player.wh);
        player.v = clamp(Number(msg.v), 0, 150, player.v);
        player.gear = Math.round(clamp(Number(msg.gear), 1, 6, player.gear));
        player.rpm = clamp(Number(msg.rpm), 0, 18000, player.rpm);
        player.bikeIdx = Math.round(clamp(Number(msg.bikeIdx), 0, 4, player.bikeIdx));
        player.steer = clamp(Number(msg.steer), -0.8, 0.8, player.steer);
        player.sus0 = clamp(Number(msg.sus0), -0.15, 0.15, player.sus0);
        player.sus1 = clamp(Number(msg.sus1), -0.15, 0.15, player.sus1);
        player.fall = Boolean(msg.fall);
        player.eng = msg.eng !== false;
        player.foot = Boolean(msg.foot);
        player.fx = clamp(Number(msg.fx), -2500, 2500, player.x);
        player.fz = clamp(Number(msg.fz), -2500, 2500, player.z);
        player.fh = clamp(Number(msg.fh), -10, 10, player.h);
        player.tuck = clamp(Number(msg.tuck), -0.5, 1.2, 0);
        player.hang = clamp(Number(msg.hang), -1.2, 1.2, 0);
        player.thr = clamp(Number(msg.thr), 0, 1, 0);
        player.brk = clamp(Number(msg.brk), 0, 1, 0);
        player.light = msg.light !== false;
        player.revWalk = clamp(Number(msg.revWalk), 0, 1, 0);
        player.updatedAt = Date.now();

        broadcastRoom(
          currentRoom,
          {
            type: 'player:state',
            id,
            bikeIdx: player.bikeIdx,
            x: player.x,
            y: player.y,
            z: player.z,
            h: player.h,
            lean: player.lean,
            wh: player.wh,
            v: player.v,
            gear: player.gear,
            rpm: player.rpm,
            steer: player.steer,
            sus0: player.sus0,
            sus1: player.sus1,
            fall: player.fall,
            eng: player.eng,
            foot: player.foot,
            fx: player.fx,
            fz: player.fz,
            fh: player.fh,
            tuck: player.tuck,
            hang: player.hang,
            thr: player.thr,
            brk: player.brk,
            light: player.light,
            revWalk: player.revWalk,
          },
          ws,
        );
      }
    });

    ws.on('close', () => removeClient(ws));
    ws.on('error', () => removeClient(ws));
  });

  // Heartbeat pruning dead sockets
  const heartbeat = setInterval(() => {
    for (const [ws, meta] of clients) {
      if (!meta.isAlive) {
        removeClient(ws);
        ws.terminate();
        continue;
      }
      meta.isAlive = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => clearInterval(heartbeat));

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ruta libre server running on http://0.0.0.0:${PORT} (ws: /ws)`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
