import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {promisify} from 'util';
import zlib from 'zlib';
import {WebSocket, WebSocketServer} from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const MAX_MESSAGE_BYTES = 4096;
const MAX_MESSAGES_PER_SECOND = 60; // el juego envía unos 18
const MAX_PLAYERS_PER_ROOM = 24;

interface PlayerHit {
  to: string;
  n: number;
  nx: number;
  nz: number;
  vn: number;
}

interface PlayerState {
  id: string;
  name: string;
  room: string;
  color: string;
  style: string;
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
  rodBlown: boolean;
  fuel: number;
  pingMs: number;
  towTo: string;
  towGas: number;
  stunt: number;
  foot: boolean;
  push: boolean;
  mnt: number;
  wave: boolean;
  kick: number;
  dirt: number;
  fx: number;
  fz: number;
  fh: number;
  tuck: number;
  hang: number;
  thr: number;
  brk: number;
  light: boolean;
  revWalk: number;
  horn: boolean;
  gar: boolean;
  doll: number[] | null;
  hit: PlayerHit | null;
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

// Tráfico común de cada sala. La posición base de los coches sale del reloj del servidor;
// aquí solo viajan los desvíos (frenadas, cerrar el paso), los espejos rotos y el coche que
// persigue a alguien. Los espejos se guardan para quien entre después.
const trafMirrors = new Map<string, Map<number, number>>();
const MAX_CAR_ID = 12000;

function carId(raw: unknown): number {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= MAX_CAR_ID ? raw : -1;
}

function readTraf(roomId: string, msg: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const list = (raw: unknown, max: number): unknown[][] =>
    (Array.isArray(raw) ? raw.slice(0, max) : []).filter(
      (r): r is unknown[] => Array.isArray(r) && carId(r[0]) >= 0,
    );
  // [coche, retraso, ritmo, desvío lateral, claxon]
  out.c = list(msg.c, 40).map((r) => [
    r[0],
    clamp(r[1], 0, 20000, 0),
    clamp(r[2], 0, 1.2, 1),
    clamp(r[3], -7, 7, 0),
    r[4] === 1 ? 1 : 0,
  ]);
  // [coche, 1 derecho + 2 izquierdo]
  const broken = list(msg.b, 20)
    .map((r) => [r[0] as number, Math.round(clamp(r[1], 0, 3, 0))])
    .filter((r) => r[1] > 0);
  if (broken.length) {
    let store = trafMirrors.get(roomId);
    if (!store) trafMirrors.set(roomId, (store = new Map()));
    for (const [car, bits] of broken) if (store.has(car) || store.size < 600) store.set(car, (store.get(car) ?? 0) | bits);
    out.b = broken;
  }
  // [coche, x, z, rumbo, velocidad, freno, luces de emergencia]
  const a = msg.a;
  if (Array.isArray(a) && carId(a[0]) >= 0) {
    out.a = [
      a[0],
      clamp(a[1], -2700, 2700, 0),
      clamp(a[2], -2700, 2700, 0),
      wrapAngle(a[3], 0),
      clamp(a[4], 0, 60, 0),
      a[5] === 1 ? 1 : 0,
      a[6] === 1 ? 1 : 0,
    ];
  }
  return out;
}

// Los mensajes llegan de fuera: nunca convertir valores (Number()/String() sobre un
// objeto hostil lanza una excepción), solo aceptar números y textos de verdad.
function clamp(n: unknown, min: number, max: number, fallback = 0): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

// Un rumbo es circular: se normaliza a [-PI, PI] en vez de recortarlo.
function wrapAngle(n: unknown, fallback = 0): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.atan2(Math.sin(n), Math.cos(n)) : fallback;
}

function cleanRoom(raw: unknown): string {
  const s = (typeof raw === 'string' ? raw : 'LIBRE')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
  return s || 'LIBRE';
}

function cleanName(raw: unknown, id: string): string {
  const s = (typeof raw === 'string' ? raw : '')
    .trim()
    .replace(/[<>&"'`]/g, '')
    .slice(0, 16);
  return s || `Piloto ${id}`;
}

// Colores elegidos: «moto,chaqueta,detalles,casco», cada uno vacío o #rrggbb.
function cleanStyle(raw: unknown): string {
  return typeof raw === 'string' && /^(#[0-9a-f]{6})?(,(#[0-9a-f]{6})?){3,10}(,[0-4]?(,(#[0-9a-f]{6})?(,[0-3]?)?)?)?$/i.test(raw) ? raw.toLowerCase() : ',,,';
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

// Aviso de choque entre motos: a quién, número de golpe, dirección y velocidad del impacto.
function readHit(raw: unknown): PlayerHit | null {
  if (!raw || typeof raw !== 'object') return null;
  const hit = raw as Record<string, unknown>;
  if (typeof hit.to !== 'string' || hit.to.length > 64) return null;
  return {
    to: hit.to,
    n: clamp(hit.n, 0, 1e6, 0),
    nx: clamp(hit.nx, -1, 1, 0),
    nz: clamp(hit.nz, -1, 1, 0),
    vn: clamp(hit.vn, 0, 120, 0),
  };
}

// postura de una caída: 3 de posición, 8 de giros y 13 articulaciones de 3
function readDoll(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length !== 50) return null;
  if (!raw.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  return raw.map((n, i) => {
    const max = i < 3 ? 2700 : i < 11 ? 1 : 120;
    return Math.max(-max, Math.min(max, n));
  });
}

function broadcastRoom(roomId: string, payload: unknown, exceptWs?: WebSocket): void {
  const raw = JSON.stringify(payload);
  for (const [ws, meta] of clients) {
    if (meta.room === roomId && ws !== exceptWs && ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function broadcastAll(payload: unknown): void {
  const raw = JSON.stringify(payload);
  for (const [ws] of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

// Carreras: dos circuitos (1 km de autovía y una vuelta al autódromo), cada uno con su círculo.
// El primero que entra en un círculo abre su sala de 30 s y los demás se suman. Al salir la
// parrilla la sala queda vacía y la siguiente persona abre otra.
const RACE_WAIT = 30000;
const TRACKS = ['km', 'pista'] as const;
type Track = (typeof TRACKS)[number];
const TRACK_BOUNDS: Record<Track, [number, number]> = {
  km: [5, 300],
  pista: [20, 600],
};
const LEADERBOARD_LIMIT = 10;
const RECORDS_FILE = path.resolve(__dirname, 'records.json');

interface RecordEntry {
  name: string;
  bikeIdx: number;
  t: number;
  at: number;
}
type RecordsMap = Record<Track, RecordEntry[]>;

function isValidTrack(raw: unknown): raw is Track {
  return raw === 'km' || raw === 'pista';
}

function sanitizeRecordEntry(raw: unknown, track: Track): RecordEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const [minT, maxT] = TRACK_BOUNDS[track];
  if (typeof o.t !== 'number' || !Number.isFinite(o.t) || o.t < minT || o.t > maxT) return null;
  const name = cleanName(o.name, 'Piloto');
  const bikeIdx = Math.round(clamp(o.bikeIdx, 0, 19, 0));
  const at = typeof o.at === 'number' && Number.isFinite(o.at) && o.at > 0 ? Math.round(o.at) : Date.now();
  return {name, bikeIdx, t: Math.round(o.t * 1000) / 1000, at};
}

function loadRecords(): RecordsMap {
  const empty: RecordsMap = {km: [], pista: []};
  try {
    if (!fs.existsSync(RECORDS_FILE)) return empty;
    const parsed = JSON.parse(fs.readFileSync(RECORDS_FILE, 'utf8')) as Partial<Record<Track, unknown>>;
    for (const track of TRACKS) {
      const list = Array.isArray(parsed?.[track]) ? (parsed[track] as unknown[]) : [];
      empty[track] = list
        .map((item) => sanitizeRecordEntry(item, track))
        .filter((e): e is RecordEntry => e !== null)
        .sort((a, b) => a.t - b.t)
        .slice(0, LEADERBOARD_LIMIT);
    }
  } catch {
    return {km: [], pista: []};
  }
  return empty;
}

const records: RecordsMap = loadRecords();
let recordsSaveChain = Promise.resolve();

function saveRecords(): void {
  const data = JSON.stringify(records, null, 2);
  recordsSaveChain = recordsSaveChain
    .then(async () => {
      const tmp = `${RECORDS_FILE}.tmp`;
      await fs.promises.writeFile(tmp, data, 'utf8');
      await fs.promises.rename(tmp, RECORDS_FILE);
    })
    .catch(() => {
      // If disk is read-only, keep records safely in memory.
    });
}

function recordsSnapshot(): RecordsMap {
  return {
    km: records.km.map((e) => ({...e})),
    pista: records.pista.map((e) => ({...e})),
  };
}

function submitRecord(track: Track, rawName: unknown, rawBikeIdx: unknown, rawT: unknown): {updated: boolean; rank: number} {
  const [minT, maxT] = TRACK_BOUNDS[track];
  if (typeof rawT !== 'number' || !Number.isFinite(rawT) || rawT < minT || rawT > maxT) {
    return {updated: false, rank: -1};
  }
  const t = Math.round(rawT * 1000) / 1000;
  const name = cleanName(rawName, 'Piloto');
  const bikeIdx = Math.round(clamp(rawBikeIdx, 0, 19, 0));
  const key = name.toLowerCase();
  const list = records[track];
  const existingIdx = list.findIndex((e) => e.name.toLowerCase() === key);
  let updated = false;
  if (existingIdx >= 0) {
    if (t < list[existingIdx].t) {
      list[existingIdx] = {name, bikeIdx, t, at: Date.now()};
      updated = true;
    }
  } else {
    list.push({name, bikeIdx, t, at: Date.now()});
    updated = true;
  }
  if (!updated) return {updated: false, rank: existingIdx + 1};
  list.sort((a, b) => a.t - b.t || a.at - b.at);
  if (list.length > LEADERBOARD_LIMIT) list.length = LEADERBOARD_LIMIT;
  const rank = list.findIndex((e) => e.name.toLowerCase() === key) + 1;
  if (rank === 0) return {updated: false, rank: -1};
  saveRecords();
  broadcastAll({type: 'race:records', records: recordsSnapshot()});
  return {updated: true, rank};
}

interface Lobby {
  ids: string[];
  startAt: number;
  timer: NodeJS.Timeout;
}
const lobbies = new Map<string, Lobby>();
const races = new Map<string, {room: string; track: Track; ids: string[]; done: Set<string>}>();
let nextRace = 1;
const lobbyKey = (roomId: string, track: Track) => `${track}|${roomId}`;

function lobbyMsg(roomId: string, track: Track) {
  const l = lobbies.get(lobbyKey(roomId, track));
  return {
    type: 'race:lobby',
    track,
    ids: l ? l.ids : [],
    left: l ? Math.max(0, l.startAt - Date.now()) : 0,
  };
}

function startRace(roomId: string, track: Track): void {
  const l = lobbies.get(lobbyKey(roomId, track));
  if (!l) return;
  lobbies.delete(lobbyKey(roomId, track));
  const race = `r${nextRace++}`;
  races.set(race, {room: roomId, track, ids: l.ids, done: new Set()});
  setTimeout(() => races.delete(race), 600000).unref();
  broadcastRoom(roomId, {type: 'race:go', race, track, ids: l.ids, tree: 3 + Math.random() * 1.6});
  broadcastRoom(roomId, lobbyMsg(roomId, track));
}

function joinRace(roomId: string, id: string, track: Track): void {
  leaveRace(roomId, id, track);
  const key = lobbyKey(roomId, track);
  let l = lobbies.get(key);
  if (!l) {
    l = {ids: [], startAt: Date.now() + RACE_WAIT, timer: setTimeout(() => startRace(roomId, track), RACE_WAIT)};
    lobbies.set(key, l);
  }
  if (!l.ids.includes(id)) l.ids.push(id);
  broadcastRoom(roomId, lobbyMsg(roomId, track));
}

function leaveRace(roomId: string, id: string, except?: Track): void {
  for (const track of TRACKS) {
    const key = lobbyKey(roomId, track);
    const l = lobbies.get(key);
    if (track === except || !l || !l.ids.includes(id)) continue;
    l.ids = l.ids.filter((q) => q !== id);
    if (!l.ids.length) {
      clearTimeout(l.timer);
      lobbies.delete(key);
    }
    broadcastRoom(roomId, lobbyMsg(roomId, track));
  }
}

function removeClient(ws: WebSocket): void {
  const meta = clients.get(ws);
  if (!meta) return;
  clients.delete(ws);
  leaveRace(meta.room, meta.id);
  const room = rooms.get(meta.room);
  if (room) {
    room.delete(meta.id);
    if (room.size === 0) {
      rooms.delete(meta.room);
      trafMirrors.delete(meta.room);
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
    // Solo totales: el nombre de la sala es lo único que la hace privada.
    let players = 0;
    for (const room of rooms.values()) players += room.size;
    res.json({rooms: rooms.size, totalPlayers: players});
  });

  const recordRate = new Map<string, {start: number; count: number}>();
  app.get('/api/records', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(recordsSnapshot());
  });
  app.post('/api/records', (req, res) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const bucket = recordRate.get(ip);
    if (!bucket || now - bucket.start > 60000) {
      recordRate.set(ip, {start: now, count: 1});
    } else if (++bucket.count > 20) {
      res.status(429).json({ok: false, error: 'too_many_requests'});
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || !isValidTrack(body.track)) {
      res.status(400).json({ok: false, error: 'invalid_track'});
      return;
    }
    const [minT, maxT] = TRACK_BOUNDS[body.track];
    if (typeof body.t !== 'number' || !Number.isFinite(body.t) || body.t < minT || body.t > maxT) {
      res.status(400).json({ok: false, error: 'invalid_time'});
      return;
    }
    const result = submitRecord(body.track, body.name, body.bikeIdx, body.t);
    res.json({ok: true, ...result, records: recordsSnapshot()});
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
    // Modelos, código y página se envían comprimidos (la mitad de descarga). Cada archivo se
    // comprime una sola vez y queda en memoria; si algo falla, sigue el envío normal de abajo.
    const gzip = promisify(zlib.gzip);
    const packed = new Map<string, Promise<Buffer>>();
    app.get(/\.(?:html|js|css|bin|svg|webmanifest)$/i, async (req, res, next) => {
      try {
        if (!req.acceptsEncodings('gzip')) return next();
        const file = path.join(distDir, decodeURIComponent(req.path));
        if (!file.startsWith(distDir + path.sep)) return next();
        const stat = await fs.promises.stat(file);
        const key = `${file}|${stat.size}|${stat.mtimeMs}`;
        let body = packed.get(key);
        if (!body) {
          body = fs.promises.readFile(file).then((raw) => gzip(raw, {level: 6}));
          packed.set(key, body);
          body.catch(() => packed.delete(key));
        }
        const data = await body;
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('ETag', `"${stat.size.toString(16)}-${Math.round(stat.mtimeMs).toString(16)}-gz"`);
        if (!res.getHeader('Cache-Control')) res.setHeader('Cache-Control', 'public, max-age=0');
        res.type(path.extname(file));
        res.send(data);
      } catch {
        next();
      }
    });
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
  const wss = new WebSocketServer({noServer: true, maxPayload: MAX_MESSAGE_BYTES});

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

    let windowStart = 0;
    let windowCount = 0;
    let lastBlastAt = 0;

    ws.on('message', (data) => {
      const now = Date.now();
      if (now - windowStart >= 1000) {
        windowStart = now;
        windowCount = 0;
      }
      if (++windowCount > MAX_MESSAGES_PER_SECOND) return;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendJson(ws, {type: 'pong', t: msg.t ?? Date.now(), now: Date.now()});
        return;
      }

      if (msg.type === 'join') {
        const nextRoom = cleanRoom(msg.room);
        const name = cleanName(msg.name, id);
        const bikeIdx = Math.round(clamp(msg.bikeIdx, 0, 19, 0));

        const target = rooms.get(nextRoom);
        if (target && !target.has(id) && target.size >= MAX_PLAYERS_PER_ROOM) {
          sendJson(ws, {type: 'full', room: nextRoom, max: MAX_PLAYERS_PER_ROOM});
          return;
        }

        if (currentRoom && currentRoom !== nextRoom) {
          leaveRace(currentRoom, id);
          const prev = rooms.get(currentRoom);
          if (prev) {
            prev.delete(id);
            if (prev.size === 0) {
              rooms.delete(currentRoom);
              trafMirrors.delete(currentRoom);
            }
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
          style: cleanStyle(msg.style),
          bikeIdx,
          x: clamp(msg.x, -2700, 2700, 0),
          y: clamp(msg.y, -50, 500, 0),
          z: clamp(msg.z, -2700, 2700, 0),
          h: wrapAngle(msg.h, 0),
          lean: clamp(msg.lean, -1.4, 1.4, 0),
          wh: clamp(msg.wh, -0.5, 1.4, 0),
          v: clamp(msg.v, -5, 150, 0),
          gear: Math.round(clamp(msg.gear, 1, 6, 1)),
          rpm: clamp(msg.rpm, 0, 18000, 1400),
          steer: clamp(msg.steer, -0.8, 0.8, 0),
          sus0: clamp(msg.sus0, -0.15, 0.15, 0),
          sus1: clamp(msg.sus1, -0.15, 0.15, 0),
          fall: Boolean(msg.fall),
          eng: msg.eng !== false,
          rodBlown: Boolean(msg.rodBlown),
          fuel: clamp(msg.fuel, 0, 1, 1),
          pingMs: clamp(msg.pingMs, 0, 2500, 0),
          towTo: '',
          towGas: 0,
          stunt: clamp(msg.stunt, 0, 1, 0),
          foot: Boolean(msg.foot),
          push: Boolean(msg.push),
          mnt: clamp(msg.mnt, -1, 2, -1),
          wave: Boolean(msg.wave),
          kick: Math.round(clamp(msg.kick, -1, 1, 0)),
          dirt: clamp(msg.dirt, 0, 91, 0),
          fx: clamp(msg.fx, -2700, 2700, clamp(msg.x, -2700, 2700, 0)),
          fz: clamp(msg.fz, -2700, 2700, clamp(msg.z, -2700, 2700, 0)),
          fh: wrapAngle(msg.fh, wrapAngle(msg.h, 0)),
          tuck: clamp(msg.tuck, -0.5, 1.2, 0),
          hang: clamp(msg.hang, -1.2, 1.2, 0),
          thr: clamp(msg.thr, 0, 1, 0),
          brk: clamp(msg.brk, 0, 1, 0),
          light: msg.light !== false,
          revWalk: clamp(msg.revWalk, 0, 1, 0),
          horn: msg.horn === true,
          gar: msg.gar === true,
          doll: readDoll(msg.doll),
          hit: readHit(msg.hit),
          updatedAt: Date.now(),
        };
        room.set(id, state);

        const existing = Array.from(room.values()).filter((p) => p.id !== id);
        const traf = Array.from(trafMirrors.get(nextRoom) ?? []);
        sendJson(ws, {type: 'init', selfId: id, room: nextRoom, color, players: existing, now: Date.now(), traf, records: recordsSnapshot()});
        broadcastRoom(nextRoom, {type: 'player:joined', player: state}, ws);
        return;
      }

      if (currentRoom && typeof msg.type === 'string' && msg.type.startsWith('race:')) {
        const player = rooms.get(currentRoom)?.get(id);
        if (!player) return;
        if (msg.type === 'race:join') joinRace(currentRoom, id, msg.track === 'pista' ? 'pista' : 'km');
        else if (msg.type === 'race:leave') leaveRace(currentRoom, id);
        else if (msg.type === 'race:fin') {
          const r = typeof msg.race === 'string' ? races.get(msg.race) : undefined;
          const t = clamp(msg.t, 0, 600, 0);
          if (!r || r.room !== currentRoom || !r.ids.includes(id) || r.done.has(id) || t <= 0) return;
          r.done.add(id);
          broadcastRoom(currentRoom, {type: 'race:fin', race: msg.race, id, t}, ws);
          submitRecord(r.track, player.name, player.bikeIdx, t);
        } else if (msg.type === 'race:record' && isValidTrack(msg.track)) {
          submitRecord(msg.track, player.name, msg.bikeIdx ?? player.bikeIdx, msg.t);
        }
        return;
      }

      if (msg.type === 'blast' && currentRoom) {
        const player = rooms.get(currentRoom)?.get(id);
        if (!player || now - lastBlastAt < 3500) return;
        lastBlastAt = now;
        broadcastRoom(currentRoom, {type: 'player:blast', id}, ws);
        return;
      }

      if (msg.type === 'traf' && currentRoom) {
        if (!rooms.get(currentRoom)?.has(id)) return;
        broadcastRoom(currentRoom, {type: 'traf', id, ...readTraf(currentRoom, msg)}, ws);
        return;
      }

      if (msg.type === 'style' && currentRoom) {
        const player = rooms.get(currentRoom)?.get(id);
        if (!player) return;
        const style = cleanStyle(msg.style);
        if (style === player.style) return;
        player.style = style;
        broadcastRoom(currentRoom, {type: 'player:style', id, style}, ws);
        return;
      }

      if (msg.type === 'state' && currentRoom) {
        const room = rooms.get(currentRoom);
        const player = room?.get(id);
        if (!player) return;

        player.x = clamp(msg.x, -2700, 2700, player.x);
        player.y = clamp(msg.y, -50, 500, player.y);
        player.z = clamp(msg.z, -2700, 2700, player.z);
        player.h = wrapAngle(msg.h, player.h);
        player.lean = clamp(msg.lean, -1.4, 1.4, player.lean);
        player.wh = clamp(msg.wh, -0.5, 1.4, player.wh);
        player.v = clamp(msg.v, -5, 150, player.v);
        player.gear = Math.round(clamp(msg.gear, 1, 6, player.gear));
        player.rpm = clamp(msg.rpm, 0, 18000, player.rpm);
        player.bikeIdx = Math.round(clamp(msg.bikeIdx, 0, 19, player.bikeIdx));
        player.steer = clamp(msg.steer, -0.8, 0.8, player.steer);
        player.sus0 = clamp(msg.sus0, -0.15, 0.15, player.sus0);
        player.sus1 = clamp(msg.sus1, -0.15, 0.15, player.sus1);
        player.fall = Boolean(msg.fall);
        player.eng = msg.eng !== false;
        player.rodBlown = Boolean(msg.rodBlown);
        player.fuel = clamp(msg.fuel, 0, 1, 1);
        player.pingMs = clamp(msg.pingMs, 0, 2500, player.pingMs);
        player.stunt = clamp(msg.stunt, 0, 1, 0);
        const previousTowId = player.towTo;
        player.towTo = '';
        player.towGas = 0;
        player.foot = Boolean(msg.foot);
        player.push = Boolean(msg.push);
        player.mnt = clamp(msg.mnt, -1, 2, -1);
        player.wave = Boolean(msg.wave);
        player.kick = Math.round(clamp(msg.kick, -1, 1, 0));
        player.dirt = clamp(msg.dirt, 0, 91, player.dirt);
        player.fx = clamp(msg.fx, -2700, 2700, player.x);
        player.fz = clamp(msg.fz, -2700, 2700, player.z);
        player.fh = wrapAngle(msg.fh, player.h);
        player.tuck = clamp(msg.tuck, -0.5, 1.2, 0);
        player.hang = clamp(msg.hang, -1.2, 1.2, 0);
        player.thr = clamp(msg.thr, 0, 1, 0);
        player.brk = clamp(msg.brk, 0, 1, 0);
        player.light = msg.light !== false;
        player.revWalk = clamp(msg.revWalk, 0, 1, 0);
        player.horn = msg.horn === true;
        player.gar = msg.gar === true;
        player.doll = player.fall ? readDoll(msg.doll) : null;
        player.hit = readHit(msg.hit);
        // El remolque solo se autoriza dentro de la sala y con motos paralelas.
        const requestedTow = typeof msg.towTo === 'string' && msg.towTo.length <= 64 ? msg.towTo : '';
        const towTarget = requestedTow ? room.get(requestedTow) : undefined;
        if (towTarget && towTarget.id !== id && player.eng && player.fuel > 0.002 && !player.rodBlown && !player.fall && !player.foot && !player.gar &&
            (towTarget.rodBlown || towTarget.fuel <= 0.002) && !towTarget.fall && !towTarget.foot && !towTarget.gar && Math.abs(towTarget.v) <= 80 / 3.6 + 0.5 && Date.now() - towTarget.updatedAt < 1500) {
          const dx = towTarget.x - player.x, dz = towTarget.z - player.z;
          const side = dx * Math.cos(player.h) - dz * Math.sin(player.h);
          const along = dx * Math.sin(player.h) + dz * Math.cos(player.h);
          const distance = Math.hypot(dx, dz);
          const heading = Math.atan2(Math.sin(towTarget.h - player.h), Math.cos(towTarget.h - player.h));
          const continuing = previousTowId === towTarget.id;
          const sideMin = continuing ? 0.10 : 0.35;
          const sideMax = continuing ? 3.25 : 2.65;
          const alongMax = continuing ? 3.0 : 2.2;
          const maxDistance = continuing ? 5.8 : 4.2;
          const maxHeading = continuing ? 1.25 : 1.0;
          const alreadyTowed = Array.from(room.values()).some((p) => p.id !== id && p.towTo === towTarget.id && Date.now() - p.updatedAt < 350);
          if (!alreadyTowed && side >= sideMin && side <= sideMax && Math.abs(along) <= alongMax && distance <= maxDistance && Math.abs(heading) <= maxHeading) {
            player.towTo = towTarget.id;
            player.towGas = clamp(msg.towGas, 0, 1, player.thr);
            player.v = clamp(player.v, -80 / 3.6, 80 / 3.6, 0);
          }
        }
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
            rodBlown: player.rodBlown,
            fuel: player.fuel,
            pingMs: player.pingMs,
            towTo: player.towTo,
            towGas: player.towGas,
            stunt: player.stunt,
            foot: player.foot,
            push: player.push,
            mnt: player.mnt,
            wave: player.wave,
            kick: player.kick,
            dirt: player.dirt,
            fx: player.fx,
            fz: player.fz,
            fh: player.fh,
            tuck: player.tuck,
            hang: player.hang,
            thr: player.thr,
            brk: player.brk,
            light: player.light,
            revWalk: player.revWalk,
            horn: player.horn,
            gar: player.gar,
            doll: player.doll,
            hit: player.hit,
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
