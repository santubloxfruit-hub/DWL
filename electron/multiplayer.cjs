const {WebSocket, WebSocketServer} = require('ws');
const COLORS = ['#ef4444','#38bdf8','#22c55e','#f59e0b','#a855f7','#f97316','#ec4899','#14b8a6'];
function attachMultiplayer(server) {
  const rooms = new Map(), clients = new Map(); let nextId = 1;
  const clamp = (n,min,max,fallback=0) => Number.isFinite(n) ? Math.max(min,Math.min(max,n)) : fallback;
  const cleanRoom = raw => String(raw ?? 'LIBRE').toUpperCase().replace(/[^A-Z0-9_-]/g,'').slice(0,12) || 'LIBRE';
  const cleanName = (raw,id) => String(raw ?? '').trim().replace(/[<>&"']/g,'').slice(0,16) || ('Piloto '+id);
  const getRoom = id => { if (!rooms.has(id)) rooms.set(id,new Map()); return rooms.get(id); };
  const send = (ws,data) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
  const broadcast = (room,data,except) => { const raw=JSON.stringify(data); for (const [ws,meta] of clients) if (meta.room===room && ws!==except && ws.readyState===WebSocket.OPEN) ws.send(raw); };
  const remove = ws => { const meta=clients.get(ws); if (!meta) return; clients.delete(ws); const room=rooms.get(meta.room); if (room) { room.delete(meta.id); if (!room.size) rooms.delete(meta.room); } if (meta.room) broadcast(meta.room,{type:'player:left',id:meta.id}); };
  const wss = new WebSocketServer({server,path:'/ws',maxPayload:16384});
  wss.on('connection',ws => {
    const id=String(nextId++), color=COLORS[Number(id)%COLORS.length]; let currentRoom='';
    const meta={id,room:'',ws,isAlive:true}; clients.set(ws,meta); ws.on('pong',()=>{meta.isAlive=true;});
    ws.on('message',data => {
      let msg; try { msg=JSON.parse(String(data)); } catch { return; }
      if (!msg || typeof msg.type!=='string') return;
      if (msg.type==='ping') { send(ws,{type:'pong',t:msg.t ?? Date.now()}); return; }
      if (msg.type==='join') {
        const nextRoom=cleanRoom(msg.room), name=cleanName(msg.name,id), bikeIdx=Math.round(clamp(Number(msg.bikeIdx),0,4,0));
        if (currentRoom && currentRoom!==nextRoom) { const old=rooms.get(currentRoom); if (old) { old.delete(id); if (!old.size) rooms.delete(currentRoom); } broadcast(currentRoom,{type:'player:left',id},ws); }
        currentRoom=nextRoom; meta.room=nextRoom; const room=getRoom(nextRoom);
        const state={id,name,room:nextRoom,color,bikeIdx,x:clamp(Number(msg.x),-2500,2500),y:clamp(Number(msg.y),-50,500),z:clamp(Number(msg.z),-2500,2500),h:clamp(Number(msg.h),-10,10),lean:clamp(Number(msg.lean),-1.4,1.4),wh:clamp(Number(msg.wh),-.5,1.4),v:clamp(Number(msg.v),0,150),gear:Math.round(clamp(Number(msg.gear),1,6,1)),rpm:clamp(Number(msg.rpm),0,18000,1400),steer:clamp(Number(msg.steer),-.8,.8),sus0:clamp(Number(msg.sus0),-.15,.15),sus1:clamp(Number(msg.sus1),-.15,.15),fall:Boolean(msg.fall),updatedAt:Date.now()};
        room.set(id,state); send(ws,{type:'init',selfId:id,room:nextRoom,color,players:Array.from(room.values()).filter(p=>p.id!==id)}); broadcast(nextRoom,{type:'player:joined',player:state},ws); return;
      }
      if (msg.type==='state' && currentRoom) {
        const p=rooms.get(currentRoom)?.get(id); if (!p) return;
        p.x=clamp(Number(msg.x),-2500,2500,p.x); p.y=clamp(Number(msg.y),-50,500,p.y); p.z=clamp(Number(msg.z),-2500,2500,p.z); p.h=clamp(Number(msg.h),-10,10,p.h); p.lean=clamp(Number(msg.lean),-1.4,1.4,p.lean); p.wh=clamp(Number(msg.wh),-.5,1.4,p.wh); p.v=clamp(Number(msg.v),0,150,p.v); p.gear=Math.round(clamp(Number(msg.gear),1,6,p.gear)); p.rpm=clamp(Number(msg.rpm),0,18000,p.rpm); p.bikeIdx=Math.round(clamp(Number(msg.bikeIdx),0,4,p.bikeIdx)); p.steer=clamp(Number(msg.steer),-.8,.8,p.steer); p.sus0=clamp(Number(msg.sus0),-.15,.15,p.sus0); p.sus1=clamp(Number(msg.sus1),-.15,.15,p.sus1); p.fall=Boolean(msg.fall); p.updatedAt=Date.now();
        const {id:pid,bikeIdx,x,y,z,h,lean,wh,v,gear,rpm,steer,sus0,sus1,fall}=p; broadcast(currentRoom,{type:'player:state',id:pid,bikeIdx,x,y,z,h,lean,wh,v,gear,rpm,steer,sus0,sus1,fall},ws);
      }
    });
    ws.on('close',()=>remove(ws)); ws.on('error',()=>remove(ws));
  });
  const heartbeat=setInterval(()=>{ for (const [ws,meta] of clients) { if (!meta.isAlive) { remove(ws); ws.terminate(); } else { meta.isAlive=false; ws.ping(); } } },25000);
  wss.on('close',()=>clearInterval(heartbeat));
  return {rooms,get totalPlayers(){return clients.size;},close:()=>new Promise(resolve=>{clearInterval(heartbeat);for(const ws of clients.keys())ws.close(1001,'Server shutting down');wss.close(()=>resolve());})};
}
module.exports={attachMultiplayer};
