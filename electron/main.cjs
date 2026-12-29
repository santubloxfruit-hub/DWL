const {app, BrowserWindow, Menu, shell} = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const {attachMultiplayer} = require('./multiplayer.cjs');
const DIST_DIR = fs.existsSync(path.join(__dirname,'dist')) ? path.join(__dirname,'dist') : path.join(__dirname,'..','dist');
const MIME = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.mp3':'audio/mpeg','.woff':'font/woff','.woff2':'font/woff2'};
let server, multiplayer;
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');
function startLocalServer() {
 return new Promise((resolve,reject) => {
  server=http.createServer((req,res) => {
   let urlPath; try { urlPath=decodeURIComponent((req.url||'/').split('?')[0]); } catch { res.writeHead(400).end('Bad request'); return; }
   if (urlPath==='/api/online/rooms') { const list=Array.from(multiplayer.rooms.entries()).map(([room,players])=>({room,count:players.size})); res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify({rooms:list,totalPlayers:multiplayer.totalPlayers})); return; }
   const relative=urlPath.replace(/^[/\\]+/,''); const root=path.resolve(DIST_DIR); const filePath=path.resolve(root,relative||'index.html');
   if (filePath!==path.join(root,'index.html') && !filePath.startsWith(root+path.sep)) { res.writeHead(403).end('Forbidden'); return; }
   let target=filePath; if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target=path.join(target,'index.html');
   if (!fs.existsSync(target) || !fs.statSync(target).isFile()) { const acceptsHtml=String(req.headers.accept||'').includes('text/html'); if (urlPath==='/' || acceptsHtml) target=path.join(root,'index.html'); else { res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('Not found'); return; } }
   const ext=path.extname(target).toLowerCase(); res.writeHead(200,{'Content-Type':MIME[ext]||'application/octet-stream','X-Content-Type-Options':'nosniff'});
   const stream=fs.createReadStream(target); stream.on('error',()=>{if(!res.headersSent)res.writeHead(500);res.end('Read error');}); stream.pipe(res);
  });
  server.once('error',reject); server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);multiplayer=attachMultiplayer(server);resolve(server.address().port);});
 });
}
async function createWindow() {
 const port=await startLocalServer(); Menu.setApplicationMenu(null);
 const win=new BrowserWindow({width:1440,height:860,minWidth:1024,minHeight:600,title:'Drive With Lag',backgroundColor:'#070a11',autoHideMenuBar:true,icon:path.join(__dirname,'icon.ico'),webPreferences:{contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 win.webContents.on('before-input-event',(event,input)=>{if(input.type==='keyDown'&&input.key==='F11'){win.setFullScreen(!win.isFullScreen());event.preventDefault();}});
 win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('http://127.0.0.1:'))return {action:'allow'};shell.openExternal(url);return {action:'deny'};});
 await win.loadURL('http://127.0.0.1:'+port+'/');
}
app.whenReady().then(createWindow).catch(err=>{console.error('Application startup failed:',err);app.quit();});
app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow().catch(console.error);});
app.on('before-quit',()=>{if(multiplayer)multiplayer.close();if(server&&server.listening)server.close();});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
