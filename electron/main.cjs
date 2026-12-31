const {app, BrowserWindow, Menu, shell} = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIST_DIR = fs.existsSync(path.join(__dirname, 'dist'))
  ? path.join(__dirname, 'dist')
  : path.join(__dirname, '..', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
  '.webmanifest': 'application/manifest+json',
};

// Puerto fijo: localStorage (nombre, ajustes, progreso) depende del origen, y con un puerto
// distinto en cada arranque se perdería todo.
const PORTS = [41730, 41731, 41732, 0];

let server;
let win;

// Ensure smooth WebGL / 3D acceleration on Windows laptops and desktops
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');
// Portátiles con dos gráficas (Intel + NVIDIA/AMD): sin esto Windows abre la app en la integrada
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('enable-gpu-rasterization');

function startStaticServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      let urlPath;
      try {
        urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      } catch {
        res.writeHead(400).end();
        return;
      }
      const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(DIST_DIR, safeRel === '/' ? 'index.html' : safeRel);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {'Content-Type': MIME[ext] || 'application/octet-stream'});
      fs.createReadStream(filePath).pipe(res);
    });
    let attempt = 0;
    const listen = () => server.listen(PORTS[attempt], '127.0.0.1');
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && ++attempt < PORTS.length) listen();
      else reject(err);
    });
    server.on('listening', () => resolve(server.address().port));
    listen();
  });
}

async function createWindow() {
  const port = await startStaticServer();
  Menu.setApplicationMenu(null);

  win = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 1024,
    minHeight: 600,
    title: 'Ruta libre',
    backgroundColor: '#070a11',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  // Toggle borderless fullscreen with F11
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });

  // Open external links outside Electron
  win.webContents.setWindowOpenHandler(({url}) => {
    if (url.startsWith('http://127.0.0.1:')) return {action: 'allow'};
    shell.openExternal(url);
    return {action: 'deny'};
  });

  win.loadURL(`http://127.0.0.1:${port}/`);
}

// Una sola ventana: la segunda instancia no podría usar el mismo puerto
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(createWindow);
} else {
  app.quit();
}

app.on('window-all-closed', () => {
  if (server) server.close();
  if (process.platform !== 'darwin') app.quit();
});
